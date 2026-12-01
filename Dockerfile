# syntax=docker/dockerfile:1
# Override the base image when a registry mirror is unavailable, e.g.
#   docker build --build-arg PYTHON_IMAGE=docker.m.daocloud.io/library/python:3.11-slim .
ARG PYTHON_IMAGE=python:3.11-slim
FROM ${PYTHON_IMAGE}

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    METRO_START_PORT=4173 \
    METRO_START_BACKEND=sqlite \
    METRO_START_SQLITE_PATH=/app/data/metro-start.db

WORKDIR /app

# Dependencies first so source edits do not invalidate the pip layer.
# Override PIP_INDEX_URL when PyPI is unreachable from the build host.
ARG PIP_INDEX_URL=https://pypi.org/simple
COPY requirements.txt ./
RUN pip install --no-cache-dir --index-url "${PIP_INDEX_URL}" -r requirements.txt

COPY serve.py sqlstore.py ./
COPY index.html styles.css app.js ./
COPY assets ./assets

RUN useradd --create-home --uid 10001 app \
    && mkdir -p /app/data \
    && chown -R app:app /app

USER app

EXPOSE 4173
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:4173/api/health', timeout=3).status == 200 else 1)"]

CMD ["python", "serve.py"]
