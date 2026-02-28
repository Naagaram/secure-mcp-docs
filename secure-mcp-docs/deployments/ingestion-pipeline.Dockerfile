FROM python:3.11-slim
WORKDIR /app
COPY ingestion-pipeline/pyproject.toml ./pyproject.toml
COPY ingestion-pipeline/src ./src
RUN pip install --no-cache-dir .
USER 10001
CMD ["python", "-m", "ingestion_pipeline.cli", "--help"]
