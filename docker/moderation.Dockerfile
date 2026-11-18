# syntax=docker/dockerfile:1
FROM python:3.12-slim-bookworm@sha256:34386ef0cb081344d7ec1c103ba398e6e9f64e9ab3a1509accc92a4e24a07258
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg tesseract-ocr tesseract-ocr-eng tesseract-ocr-tam tesseract-ocr-hin libgomp1 ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HF_HUB_DISABLE_TELEMETRY=1 TOKENIZERS_PARALLELISM=false MODERATION_MODELS=/models MODERATION_MEDIA_DIR=/media MODERATION_THREADS=2
RUN --mount=type=secret,id=proxy_ca \
    if [ -s /run/secrets/proxy_ca ]; then export PIP_CERT=/run/secrets/proxy_ca; fi; \
    pip install --no-cache-dir torch==2.9.1 --index-url https://download.pytorch.org/whl/cpu
COPY services/moderation/requirements.txt ./requirements.txt
RUN --mount=type=secret,id=proxy_ca \
    if [ -s /run/secrets/proxy_ca ]; then export PIP_CERT=/run/secrets/proxy_ca; fi; \
    pip install --no-cache-dir -r requirements.txt
COPY services/moderation/app ./app
# Same UID as Campus's node user, to read 0600 uploads through a read-only volume.
RUN useradd --uid 1000 --create-home campus && mkdir -p /models /media && chown -R campus:campus /app /models /media
USER campus
EXPOSE 8010
CMD ["python","-m","uvicorn","app.main:app","--host","0.0.0.0","--port","8010","--workers","1","--limit-concurrency","8"]
