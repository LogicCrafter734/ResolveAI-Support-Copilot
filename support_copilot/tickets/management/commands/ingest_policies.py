import glob
import os
from django.core.management.base import BaseCommand
from tickets.ml_engine.vector_store import get_vector_store


class Command(BaseCommand):
    help = "Ingests all Markdown and text policy files from data/policies/ into ChromaDB"

    def handle(self, *args, **options):
        coll = get_vector_store().get_policies_collection()
        policy_files = sorted(glob.glob("data/policies/*.md") + glob.glob("data/policies/*.txt"))

        if not policy_files:
            self.stdout.write(self.style.WARNING("No policy files found in data/policies/"))
            return

        total_chunks = 0

        for filepath in policy_files:
            filename = os.path.basename(filepath)
            category = os.path.splitext(filename)[0].replace("_", " ").title()

            with open(filepath, "r", encoding="utf-8") as f:
                content = f.read()

            raw_sections = [s.strip() for s in content.split("\n\n") if s.strip()]

            ids, docs, metas = [], [], []
            for idx, section in enumerate(raw_sections):
                contextualized_text = f"[{category}] {section}"
                ids.append(f"{filename}_chunk_{idx}")
                docs.append(contextualized_text)
                metas.append({"source": filename, "category": category})

            if docs:
                coll.upsert(ids=ids, documents=docs, metadatas=metas)
                total_chunks += len(docs)
                self.stdout.write(f"Indexed {len(docs)} policy chunks from {filename}")

        self.stdout.write(
            self.style.SUCCESS(
                f"Successfully indexed {total_chunks} chunks. Total vectors in company_policies: {coll.count()}"
            )
        )
