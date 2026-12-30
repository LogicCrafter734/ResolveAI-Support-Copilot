import os
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand

User = get_user_model()


class Command(BaseCommand):
    help = "Creates the Agent role group and seeds a default agent user from env vars"

    def handle(self, *args, **options):
        agent_group, _ = Group.objects.get_or_create(name="Agent")

        username = os.getenv("AGENT_USERNAME")
        password = os.getenv("AGENT_PASSWORD")

        if not username or not password:
            self.stdout.write(
                self.style.WARNING("AGENT_USERNAME / AGENT_PASSWORD not set; skipping agent seed.")
            )
            return

        user, created = User.objects.get_or_create(username=username)
        if created:
            user.set_password(password)
            user.save()
        user.groups.add(agent_group)
        self.stdout.write(self.style.SUCCESS(f"Agent user '{username}' ready."))