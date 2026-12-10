"""
Rendez ML Inference Service (CPU int8 ONNX, tối ưu cho VPS/local <= 4GB RAM).
Phục vụ POST /embed (Xenova/bge-m3 int8 quantized) và tùy chọn POST /rerank.
"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import Any

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, HTTPException
from huggingface_hub import hf_hub_download
from pydantic import BaseModel
from transformers import AutoTokenizer

EMBED_MODEL_ID = os.getenv("EMBED_MODEL_ID", "Xenova/bge-m3")
EMBED_ONNX_FILE = os.getenv("EMBED_ONNX_FILE", "onnx/model_quantized.onnx")
MAX_LENGTH = int(os.getenv("EMBED_MAX_LENGTH", "256"))

state: dict[str, Any] = {"tokenizer": None, "session": None}


def _load_embedder() -> None:
    if state["session"] is not None:
        return
    tokenizer = AutoTokenizer.from_pretrained(EMBED_MODEL_ID)
    model_path = hf_hub_download(repo_id=EMBED_MODEL_ID, filename=EMBED_ONNX_FILE)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = int(os.getenv("OMP_NUM_THREADS", "2"))
    opts.inter_op_num_threads = 1
    session = ort.InferenceSession(model_path, sess_options=opts, providers=["CPUExecutionProvider"])
    state["tokenizer"] = tokenizer
    state["session"] = session


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _load_embedder()
    yield
    state["session"] = None
    state["tokenizer"] = None


app = FastAPI(title="Rendez ML Service", lifespan=lifespan)


class EmbedRequest(BaseModel):
    texts: list[str]


class RerankRequest(BaseModel):
    query: str
    docs: list[str]


@app.get("/health")
def health():
    return {"ok": state["session"] is not None, "model": EMBED_MODEL_ID, "quantized": True}


@app.post("/embed")
def embed(req: EmbedRequest):
    if not req.texts:
        return {"vectors": []}
    if state["session"] is None or state["tokenizer"] is None:
        raise HTTPException(status_code=503, detail="Embedding model not loaded")

    tokenizer = state["tokenizer"]
    session = state["session"]
    encoded = tokenizer(
        req.texts,
        padding=True,
        truncation=True,
        max_length=MAX_LENGTH,
        return_tensors="np",
    )
    feed = {
        "input_ids": encoded["input_ids"].astype(np.int64),
        "attention_mask": encoded["attention_mask"].astype(np.int64),
    }
    outputs = session.run(None, feed)
    # CLS pooling + L2 normalize (khớp @huggingface/transformers bge-m3 pooling: "cls")
    hidden = outputs[0]
    cls_vecs = hidden[:, 0, :] if hidden.ndim == 3 else hidden
    norms = np.linalg.norm(cls_vecs, axis=1, keepdims=True)
    norms = np.maximum(norms, 1e-12)
    normalized = (cls_vecs / norms).astype(np.float32)
    return {"vectors": normalized.tolist()}


@app.post("/rerank")
def rerank(req: RerankRequest):
    # Trên server <= 4GB RAM mặc định tắt Cross-Encoder nặng để API fallback mượt về RRF.
    raise HTTPException(status_code=503, detail="Reranker disabled in <=4GB RAM profile")
