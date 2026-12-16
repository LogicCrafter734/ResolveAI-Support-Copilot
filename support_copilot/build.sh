#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt
python -m spacy download en_core_web_sm
python manage.py collectstatic --no-input
python manage.py migrate

# Ingest policy documents from data/ into ChromaDB on every deploy
python manage.py shell -c "from tickets.ml_engine.ingest import ingest_policies; ingest_policies()"