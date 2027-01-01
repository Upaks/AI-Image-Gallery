"""A failed analysis must be recorded as failed, never dressed up as a completed one.

Run from the backend folder:  python -m pytest tests -q
"""
import asyncio
import os
import sys

os.environ.setdefault("SUPABASE_URL", "https://project.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-key")
os.environ.setdefault("AI_SERVICE", "mock")
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest

import main

PLACEHOLDER_WORDS = ("picture", "photo", "encountered an error", "currently unavailable", "#808080")


class Recorder:
    """Stands in for the supabase client and remembers every metadata update."""

    def __init__(self):
        self.updates = []

    def table(self, name):
        assert name == "image_metadata"
        rec = self

        class Q:
            def update(self, payload):
                self.payload = payload
                return self

            def eq(self, *_a):
                return self

            def execute(self):
                rec.updates.append(self.payload)
                return type("R", (), {"data": []})()

        return Q()


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    main.ai_cache.clear()
    rec = Recorder()
    monkeypatch.setattr(main, "supabase", rec)
    return rec


def request():
    return main.ImageProcessRequest(image_id=7, user_id="u1", image_url="https://project.supabase.co/storage/v1/object/sign/images/u1/a.jpg")


def run(coro):
    return asyncio.run(coro)


def test_a_failed_analysis_is_saved_as_failed_with_no_invented_data(fresh, monkeypatch):
    async def boom(_url):
        raise Exception("Failed to download image: HTTP 400")

    monkeypatch.setattr(main, "process_with_mock", boom)
    run(main.process_image_async(request()))

    assert fresh.updates == [{"ai_processing_status": "failed"}]  # status only: no tags, description or colors


def test_process_image_with_ai_raises_instead_of_returning_placeholders(monkeypatch):
    async def boom(_url):
        raise Exception("model exploded")

    monkeypatch.setattr(main, "process_with_mock", boom)
    with pytest.raises(Exception, match="model exploded"):
        run(main.process_image_with_ai("https://x/y.jpg"))


def test_an_empty_description_counts_as_a_failure(fresh, monkeypatch):
    async def empty(_url):
        return {"tags": ["sea"], "description": "   ", "colors": ["#112233"]}

    monkeypatch.setattr(main, "process_with_mock", empty)
    run(main.process_image_async(request()))
    assert fresh.updates == [{"ai_processing_status": "failed"}]


def test_a_failure_is_not_cached_so_a_retry_really_retries(fresh, monkeypatch):
    calls = {"n": 0}

    async def flaky(_url):
        calls["n"] += 1
        if calls["n"] == 1:
            raise Exception("model was asleep")
        return {"tags": ["sea"], "description": "a calm sea", "colors": ["#112233"]}

    monkeypatch.setattr(main, "process_with_mock", flaky)
    run(main.process_image_async(request()))
    run(main.process_image_async(request()))

    assert fresh.updates[0] == {"ai_processing_status": "failed"}
    assert fresh.updates[1] == {
        "description": "a calm sea",
        "tags": ["sea"],
        "colors": ["#112233"],
        "ai_processing_status": "completed",
    }


def test_a_real_result_is_saved_as_completed(fresh, monkeypatch):
    async def ok(_url):
        return {"tags": ["dog", "grass"], "description": "a dog on grass", "colors": ["#445566"]}

    monkeypatch.setattr(main, "process_with_mock", ok)
    run(main.process_image_async(request()))
    assert fresh.updates[-1]["ai_processing_status"] == "completed"
    assert fresh.updates[-1]["description"] == "a dog on grass"


def test_no_placeholder_text_is_left_in_the_code_paths():
    source = open(main.__file__, encoding="utf-8").read()
    for phrase in (
        "Image processing encountered an error",
        "AI analysis is currently unavailable",
        "AI analysis encountered an error",
        '["image", "photo", "picture"',
        '["#000000", "#FFFFFF", "#808080"]',
    ):
        assert phrase not in source, phrase


def test_colors_are_empty_not_invented_when_they_cannot_be_read(monkeypatch):
    class BrokenClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def get(self, *a, **k):
            raise Exception("network down")

    monkeypatch.setattr(main.httpx, "AsyncClient", lambda *a, **k: BrokenClient())
    assert run(main.extract_colors("https://x/y.jpg")) == []


def test_colors_are_not_padded_with_grey(monkeypatch):
    from PIL import Image
    import io

    buf = io.BytesIO()
    Image.new("RGB", (40, 40), (200, 40, 40)).save(buf, "PNG")  # one flat color

    class Client:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *a):
            return False

        async def get(self, *a, **k):
            return type("R", (), {"content": buf.getvalue(), "raise_for_status": lambda self: None})()

    monkeypatch.setattr(main.httpx, "AsyncClient", lambda *a, **k: Client())
    colors = run(main.extract_colors("https://x/y.png"))
    assert len(colors) == 1 and colors[0] != "#808080"


def test_short_captions_still_give_real_tags():
    tags = main.extract_tags_from_text("a man on a bed")
    assert tags == ["man", "bed"]
    assert not any(w in " ".join(tags) for w in PLACEHOLDER_WORDS)


def test_a_mistyped_ai_service_is_an_error_not_a_silent_switch_to_mock():
    for bad in ("hugingface", "openai2", "", "   ", "none"):
        with pytest.raises(RuntimeError, match="Invalid AI_SERVICE"):
            main.validate_ai_service(bad)


def test_supported_ai_services_are_accepted_even_with_stray_spaces_or_capitals():
    assert main.validate_ai_service("huggingface") == "huggingface"
    assert main.validate_ai_service(" HuggingFace ") == "huggingface"
    assert main.validate_ai_service("mock") == "mock"


def test_the_server_refuses_to_start_with_a_mistyped_ai_service():
    import subprocess

    env = {**os.environ, "AI_SERVICE": "hugingface"}
    result = subprocess.run(
        [sys.executable, "-c", "import main"],
        cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        env=env, capture_output=True, text=True, timeout=120,
    )
    assert result.returncode != 0
    assert "Invalid AI_SERVICE 'hugingface'" in result.stderr


def test_an_unsupported_service_never_falls_back_to_mock_captions(monkeypatch):
    monkeypatch.setattr(main, "AI_SERVICE", "typo")
    with pytest.raises(ValueError, match="Unsupported AI_SERVICE"):
        run(main.process_image_with_ai("https://x/y.jpg"))
