import asyncio
from io import BytesIO
import json

import httpx
from PIL import Image

from app.core.config import settings
from app.db.database import Base, SessionLocal, engine
from app.main import app
from app.services.demo_seed import seed_demo_data
from app.services.permission_service import (
    PERMISSION_UNAVAILABLE,
    verify_location_against_zones,
)


def _ensure_seeded():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db, settings.storage_path, force=False)
    finally:
        db.close()


async def _run_all_checks():
    _ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Health & Overview & Filters
        r = await client.get("/health")
        assert r.status_code == 200
        assert r.json()["status"] == "healthy"

        ov = await client.get("/api/overview")
        assert ov.status_code == 200
        data = ov.json()
        assert data["demo_mode"] is True
        assert data["monitored_stretches_count"] >= 4
        assert data["suspicious_detections_count"] >= 4
        assert "authorized personnel" in data["disclaimer"].lower()

        ov_filtered = await client.get("/api/overview?district=Erode")
        assert ov_filtered.status_code == 200
        assert ov_filtered.json()["monitored_stretches_count"] == 1

        # 2. Rivers, Observations, Detections, Status Update, Risk Recalculation
        rivers = (await client.get("/api/rivers")).json()
        assert len(rivers) >= 4
        assert all(r["state"] == "Tamil Nadu" for r in rivers)
        assert {r["district"] for r in rivers} <= {"Erode", "Karur", "Madurai", "Tirunelveli"}
        obs = (await client.get(f"/api/observations?river_stretch_id={rivers[0]['id']}")).json()
        assert len(obs) >= 2

        dets = (await client.get("/api/detections")).json()
        assert len(dets) >= 4
        det_id = dets[0]["id"]

        upd = await client.patch(
            f"/api/detections/{det_id}/status",
            json={
                "inspection_status": "Under review",
                "reviewer_role": "Pytest QA Reviewer",
                "notes": "Verified API status transition.",
            },
        )
        assert upd.status_code == 200
        assert upd.json()["inspection_status"] == "Under review"

        bad_status = await client.patch(
            f"/api/detections/{det_id}/status",
            json={"inspection_status": "Illegal Confirmed", "reviewer_role": "QA", "notes": ""},
        )
        assert bad_status.status_code == 400

        risk = await client.post(
            f"/api/detections/{det_id}/recalculate-risk",
            json={
                "change_magnitude": 40,
                "repeated_activity": 10,
                "channel_proximity": 20,
                "permission_status": 15,
                "historical_activity": 5,
                "evidence_reliability": 10,
            },
        )
        assert risk.status_code == 200
        assert 0 <= risk.json()["risk_score"] <= 100

        # 3. Compare demo observations & invalid image handling & mismatched dimensions
        res = await client.post(
            "/api/analysis/compare",
            data={
                "before_obs_id": str(obs[0]["id"]),
                "after_obs_id": str(obs[1]["id"]),
                "save_as_detection": "false",
            },
        )
        assert res.status_code == 200
        payload = res.json()
        assert payload["is_baseline_model"] is True
        assert payload["validation"]["valid"] is True
        assert "overlay_url" in payload["images"]

        # Corrupt image
        bad = await client.post(
            "/api/analysis/compare",
            files={
                "before_image": ("bad.png", b"not-an-image", "image/png"),
                "after_image": ("bad2.png", b"still-bad", "image/png"),
            },
            data={"save_as_detection": "false"},
        )
        assert bad.status_code == 400

        # Too small image
        tiny = Image.new("RGB", (32, 32), color=(100, 100, 100))
        btiny = BytesIO()
        tiny.save(btiny, format="PNG")
        bad_dim = await client.post(
            "/api/analysis/compare",
            files={
                "before_image": ("tiny1.png", btiny.getvalue(), "image/png"),
                "after_image": ("tiny2.png", btiny.getvalue(), "image/png"),
            },
            data={"save_as_detection": "false"},
        )
        assert bad_dim.status_code == 400

        # Custom PNG compare with dimension mismatch & change patch
        img1 = Image.new("RGB", (128, 128), color=(70, 95, 65))
        img2 = Image.new("RGB", (160, 160), color=(70, 95, 65))
        for x in range(50, 100):
            for y in range(50, 100):
                img2.putpixel((x, y), (220, 200, 150))
        b1, b2 = BytesIO(), BytesIO()
        img1.save(b1, format="PNG")
        img2.save(b2, format="PNG")
        ok = await client.post(
            "/api/analysis/compare",
            files={
                "before_image": ("before.png", b1.getvalue(), "image/png"),
                "after_image": ("after.png", b2.getvalue(), "image/png"),
            },
            data={"save_as_detection": "false"},
        )
        assert ok.status_code == 200
        assert ok.json()["validation"]["dimensions_matched"] is False
        assert ok.json()["metrics"]["changed_pixels"] > 0

        # Media image endpoint serves generated overlay
        img_resp = await client.get(ok.json()["images"]["overlay_url"])
        assert img_resp.status_code == 200
        assert img_resp.headers["content-type"] == "image/png"

        # 4. GeoJSON upload (valid + invalid) & Point-in-Polygon Check
        bad_geo = await client.post(
            "/api/mining-zones/upload",
            files={"file": ("bad.geojson", b"{invalid json", "application/geo+json")},
        )
        assert bad_geo.status_code == 400

        sample_geojson = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {
                        "name": "QA Test Approved Zone",
                        "river_name": "Kaveri River",
                        "district": "Erode",
                        "permit_status": "approved_demo",
                    },
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [
                            [
                                [77.740, 11.360],
                                [77.750, 11.360],
                                [77.750, 11.370],
                                [77.740, 11.370],
                                [77.740, 11.360],
                            ]
                        ],
                    },
                }
            ],
        }
        upl = await client.post(
            "/api/mining-zones/upload",
            files={"file": ("zone.geojson", json.dumps(sample_geojson).encode("utf-8"), "application/geo+json")},
        )
        assert upl.status_code == 200
        assert len(upl.json()) == 1

        chk_in = await client.post(
            "/api/mining-zones/check",
            json={"latitude": 11.365, "longitude": 77.745, "radius_m": 100, "river_name": "Kaveri River"},
        )
        assert chk_in.status_code == 200
        assert chk_in.json()["status"] == "Within an available approved boundary"

        chk_out = await client.post(
            "/api/mining-zones/check",
            json={"latitude": 11.500, "longitude": 77.900, "radius_m": 100, "river_name": "Kaveri River"},
        )
        assert chk_out.status_code == 200
        assert chk_out.json()["status"] == "Outside available approved boundaries"

        # 5. PDF Evidence Download & Environmental Metrics
        pdf_res = await client.get(f"/api/evidence/{det_id}/pdf")
        assert pdf_res.status_code == 200
        assert pdf_res.headers["content-type"] == "application/pdf"
        assert pdf_res.content[:4] == b"%PDF"

        env = await client.get("/api/environmental")
        assert env.status_code == 200
        assert len(env.json()) >= 16

        # 6. Settings, recipients and review-gated demo notifications
        settings_res = await client.get("/api/settings")
        assert settings_res.status_code == 200
        settings_body = settings_res.json()
        assert settings_body["region"]["state"] == "Tamil Nadu"
        assert settings_body["demo_mode"] is True
        assert "TWILIO_AUTH_TOKEN" not in json.dumps(settings_body["integration_status"])

        recipients_res = await client.get("/api/alerts/recipients")
        assert recipients_res.status_code == 200
        assert len(recipients_res.json()) >= 2

        alerts_res = await client.get("/api/alerts")
        assert alerts_res.status_code == 200
        seeded_alerts = alerts_res.json()
        assert len(seeded_alerts) >= 3
        assert all(a["is_demo"] for a in seeded_alerts)
        statuses = [d["delivery_status"] for a in seeded_alerts for d in a["deliveries"]]
        assert "demo_not_sent" in statuses

        created_alert = await client.post(
            "/api/alerts",
            json={"detection_id": det_id, "severity": "critical", "note": "QA review gate check"},
        )
        assert created_alert.status_code == 201
        assert created_alert.json()["approval_status"] == "pending_approval"

        approved = await client.post(
            f"/api/alerts/{created_alert.json()['id']}/approve",
            json={"approved_by": "QA Notification Approver", "note": "Approved for demo simulation"},
        )
        assert approved.status_code == 200, approved.text
        assert approved.json()["approval_status"] == "approved"
        assert approved.json()["approved_by"] == "QA Notification Approver"
        assert all(d["delivery_status"] == "demo_not_sent" for d in approved.json()["deliveries"])

        valid_payload = {
            "profile": settings_body["profile"],
            "notification_preferences": settings_body["notification_preferences"],
            "alert_thresholds": settings_body["alert_thresholds"],
            "region": settings_body["region"],
        }
        bad_payload = json.loads(json.dumps(valid_payload))
        bad_payload["profile"]["district"] = "Outside Tamil Nadu"
        bad_settings = await client.put("/api/settings", json=bad_payload)
        assert bad_settings.status_code == 422

        reset_settings = await client.post("/api/settings/reset")
        assert reset_settings.status_code == 200
        assert reset_settings.json()["region"]["state"] == "Tamil Nadu"

        # Reset demo data back to pristine state
        rst = await client.post("/api/demo/reset")
        assert rst.status_code == 200


def test_end_to_end_backend_workflow():
    asyncio.run(_run_all_checks())


def _png_bytes(width=256, height=256, color=(90, 120, 80)) -> bytes:
    buf = BytesIO()
    Image.new("RGB", (width, height), color=color).save(buf, format="PNG")
    return buf.getvalue()


def test_sentinel_status_without_keys_uses_public_source(monkeypatch):
    monkeypatch.setattr(settings, "SENTINEL_CLIENT_ID", "")
    monkeypatch.setattr(settings, "SENTINEL_CLIENT_SECRET", "")
    monkeypatch.setattr(settings, "SENTINEL_HUB_CLIENT_ID", "")
    monkeypatch.setattr(settings, "SENTINEL_HUB_CLIENT_SECRET", "")

    from app.services import sentinel_service

    def no_scene(*args, **kwargs):
        raise sentinel_service.SentinelFetchError("no scene in this window")

    # Keep the test offline: the public catalogue is never called for real.
    monkeypatch.setattr(sentinel_service, "_public_search", no_scene)

    async def scenario():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            status = await client.get("/api/satellite/status")
            assert status.status_code == 200
            body = status.json()
            assert body["configured"] is False
            assert body["public_fallback"] is True
            assert body["live_source"] == "aws-public-cog"
            assert "SENTINEL_CLIENT_ID" in body["missing_env"]
            assert "SENTINEL_CLIENT_SECRET" in body["missing_env"]
            assert "secret" not in json.dumps(body).lower().replace("client_secret", "")

            # With no key the request still runs; it reaches the public source and
            # reports the provider error instead of a missing-credentials error.
            acquire = await client.post(
                "/api/satellite/acquire",
                json={
                    "river_stretch_id": 1,
                    "before_from": "2026-01-01",
                    "before_to": "2026-01-31",
                    "after_from": "2026-03-01",
                    "after_to": "2026-03-31",
                },
            )
            assert acquire.status_code == 502
            assert "no scene in this window" in acquire.json()["detail"]

    asyncio.run(scenario())


def test_sentinel_acquire_with_mocked_provider(monkeypatch):
    _ensure_seeded()
    from app.services import sentinel_service

    monkeypatch.setattr(sentinel_service, "is_configured", lambda: True)

    calls = []

    def fake_fetch(bbox, date_from, date_to, width=512, height=512, max_cloud=None):
        calls.append((bbox, date_from, date_to))
        return _png_bytes(), {
            "scene_id": "S2A_TEST_SCENE",
            "acquisition_date": date_from,
            "cloud_cover_pct": 7.5,
            "bbox": bbox,
            "time_from": f"{date_from}T00:00:00Z",
            "time_to": f"{date_to}T23:59:59Z",
            "max_cloud_pct": max_cloud,
            "scene_found_by_catalog": True,
        }

    monkeypatch.setattr(sentinel_service, "fetch_true_colour", fake_fetch)

    async def scenario():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            rivers = (await client.get("/api/rivers")).json()
            res = await client.post(
                "/api/satellite/acquire",
                json={
                    "river_stretch_id": rivers[0]["id"],
                    "before_from": "2026-01-05",
                    "before_to": "2026-01-25",
                    "after_from": "2026-03-05",
                    "after_to": "2026-03-25",
                    "size_km": 6,
                    "max_cloud_pct": 30,
                },
            )
            assert res.status_code == 200, res.text
            payload = res.json()
            assert len(payload["observations"]) == 2
            assert payload["observations"][0]["is_demo"] is False
            assert payload["observations"][0]["acquisition_date"] == "2026-01-05"
            assert payload["scenes"][0]["scene_id"] == "S2A_TEST_SCENE"
            assert len(calls) == 2
            assert payload["limitations"]

            # The downloaded PNG is served and can feed the change pipeline
            img = await client.get(payload["observations"][0]["image_url"])
            assert img.status_code == 200
            assert img.headers["content-type"] == "image/png"

            bad = await client.post(
                "/api/satellite/acquire",
                json={
                    "river_stretch_id": rivers[0]["id"],
                    "before_from": "2026-03-01",
                    "before_to": "2026-01-01",
                    "after_from": "2026-01-01",
                    "after_to": "2026-01-31",
                },
            )
            assert bad.status_code == 400

            created_ids = [o["id"] for o in payload["observations"]]

        # Clean up: the mocked provider must not leave fake "real" observations behind
        from app.db.models import SatelliteObservation

        db = SessionLocal()
        try:
            rows = db.query(SatelliteObservation).filter(SatelliteObservation.id.in_(created_ids)).all()
            for row in rows:
                image_path = settings.storage_path / "images" / row.image_filename
                if image_path.exists():
                    image_path.unlink()
                db.delete(row)
            db.commit()
        finally:
            db.close()

    asyncio.run(scenario())


def test_unavailable_permission_boundaries():
    res = verify_location_against_zones(9.5, 78.0, zones=[], radius_m=200)
    assert res["status"] == PERMISSION_UNAVAILABLE
