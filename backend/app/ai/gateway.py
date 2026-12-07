"""The only code that talks to a chat model. Every guardrail for model calls lives here:
PII masking, timeout, JSON-schema validation, one retry, then AiUnavailable (callers fall back).
"""
from __future__ import annotations

import json
import logging
import re

from jsonschema import ValidationError, validate

from app.common.masker import mask_text
from app.config import get_settings

log = logging.getLogger(__name__)


class AiUnavailable(Exception):
    pass


def model_configured() -> bool:
    s = get_settings()
    return s.ai_enabled and bool(s.ai_api_key.strip())


def _call(system: str, user: str) -> str:
    s = get_settings()
    if s.ai_provider.startswith("anthropic"):
        from anthropic import Anthropic
        client = Anthropic(api_key=s.ai_api_key, timeout=s.ai_timeout_seconds, max_retries=0)
        reply = client.messages.create(model=s.ai_model, max_tokens=1024, system=system,
                                       messages=[{"role": "user", "content": user}])
        return "".join(block.text for block in reply.content if block.type == "text")
    from openai import AzureOpenAI, OpenAI
    if s.ai_provider.startswith("azure"):
        client = AzureOpenAI(api_key=s.ai_api_key, azure_endpoint=s.ai_endpoint, api_version=s.ai_api_version,
                             timeout=s.ai_timeout_seconds, max_retries=0)
    else:
        client = OpenAI(api_key=s.ai_api_key, timeout=s.ai_timeout_seconds, max_retries=0)
    reply = client.chat.completions.create(model=s.ai_model, messages=[
        {"role": "system", "content": system}, {"role": "user", "content": user}])
    return reply.choices[0].message.content or ""


def _parse(text: str) -> dict:
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if not match:
        raise ValueError("no JSON object in model output")
    return json.loads(match.group(0))


def generate_json(system: str, user: str, schema: dict) -> dict:
    """Return model output that satisfies `schema`, or raise AiUnavailable after one retry."""
    if not model_configured():
        raise AiUnavailable("no model configured")
    safe_user = mask_text(user)
    system = f"{system}\nReply with one JSON object matching this JSON schema, nothing else:\n{json.dumps(schema)}"
    for attempt in (1, 2):
        try:
            data = _parse(_call(system, safe_user))
            validate(data, schema)
            return data
        except (ValueError, ValidationError) as e:
            log.warning("Model output invalid (attempt %s): %s", attempt, type(e).__name__)
        except Exception as e:  # noqa: BLE001 - network, auth, timeout
            log.warning("Model call failed (attempt %s): %s", attempt, type(e).__name__)
    raise AiUnavailable("model failed twice")
