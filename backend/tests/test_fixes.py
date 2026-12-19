import asyncio

import httpx

from app.core.config import settings
from app.db.database import SessionLocal
from app.main import app
from app.db.models import RiverStretch, SatelliteObservation


def test_register_normalizes_email_and_role():
    async def scenario():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            res = await client.post(
                "/api/auth/register",
                json={
                    "name": "Test User",
                    "email": "MixedCase@Test.example",
                    "password": "secret123",
                    "role": "Administrator",
                },
            )
            assert res.status_code == 201, res.text
            body = res.json()
            assert body["user"]["email"] == "mixedcase@test.example"
            assert body["user"]["role"] == "Reviewer"
            login = await client.post(
                "/api/auth/login",
                json={"email": "MIXEDCASE@test.example", "password": "secret123"},
            )
            assert login.status_code == 200

    asyncio.run(scenario())


def test_create_river_stretch_in_live_mode():
    async def scenario():
        transport = httpx.ASGITransport(app=app)
        payload = {
            "name": "Live Test Stretch",
            "river_name": "Kaveri River",
            "district": "Erode",
            "center_lat": 11.341,
            "center_lng": 77.717,
            "size_km": 6,
        }
        original = settings.DEMO_MODE
        settings.DEMO_MODE = False
        try:
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
                res = await client.post("/api/rivers", json=payload)
                assert res.status_code == 401

                reg = await client.post(
                    "/api/auth/register",
                    json={
                        "name": "Stretch Tester",
                        "email": "stretch.test@example.com",
                        "password": "secret123",
                        "role": "Analyst",
                    },
                )
                assert reg.status_code == 201, reg.text
                token = reg.json()["token"]

                bad = await client.post(
                    "/api/rivers",
                    json={**payload, "center_lat": 200},
                    headers={"Authorization": f"Bearer {token}"},
                )
                assert bad.status_code == 422

                res = await client.post(
                    "/api/rivers",
                    json=payload,
                    headers={"Authorization": f"Bearer {token}"},
                )
                assert res.status_code == 201, res.text
                body = res.json()
                assert body["is_demo"] is False
                assert body["code"].startswith("LIVE-")
                assert body["river_name"] == "Kaveri River"
                assert body["district"] == "Erode"
                assert body["length_km"] == 6.0
                assert body["monitored_area_sq_km"] == 36.0
                assert body["geometry_geojson"]["type"] == "LineString"
                assert body["boundary_geojson"]["type"] == "Polygon"
                ring = body["boundary_geojson"]["coordinates"][0]
                assert ring[0] == ring[-1]
                lngs = [p[0] for p in ring]
                lats = [p[1] for p in ring]
                assert min(lngs) < 77.717 < max(lngs)
                assert min(lats) < 11.341 < max(lats)

                rivers = await client.get("/api/rivers")
                assert rivers.status_code == 200
                assert any(r["id"] == body["id"] for r in rivers.json())
        finally:
            settings.DEMO_MODE = original

    asyncio.run(scenario())


def test_demo_reset_keeps_live_rows():
    db = SessionLocal()
    try:
        stretch = db.query(RiverStretch).filter(RiverStretch.is_demo.is_(True)).first()
        assert stretch is not None
        live = SatelliteObservation(
            obs_code="OBS-LIVE-KEEP",
            river_stretch_id=stretch.id,
            sensor="Live Test",
            acquisition_date="2026-04-01",
            cloud_cover_pct=1.0,
            resolution_m=10.0,
            image_filename="live_keep.png",
            width_px=512,
            height_px=512,
            data_source="Live test",
            is_demo=False,
        )
        db.add(live)
        db.commit()
        live_id = live.id

        from app.services.demo_seed import seed_demo_data

        seed_demo_data(db, settings.storage_path, force=True)
        assert db.query(SatelliteObservation).filter(SatelliteObservation.id == live_id).first() is not None
        demo_count = (
            db.query(SatelliteObservation)
            .filter(SatelliteObservation.is_demo.is_(True))
            .count()
        )
        assert demo_count >= 8
    finally:
        db.close()
