FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

COPY requirements.txt feedback-training-requirements.txt onnx-export-requirements.txt onnx-conversion-requirements.txt ./
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && pip install --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt \
    && python -m venv /opt/dait-training \
    && /opt/dait-training/bin/pip install --no-cache-dir -r feedback-training-requirements.txt \
    && python -m venv /opt/dait-converter \
    && /opt/dait-converter/bin/pip install --no-cache-dir -r onnx-conversion-requirements.txt

COPY . ./

RUN mkdir -p /app/storage/studies /app/dait_data

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
