from typing import Iterable, Optional

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from accounts.models import User as AccountUser
from .models import Incident, IncidentActivity, IncidentComment

User = get_user_model()

VALID_STATUS_TRANSITIONS = {
    Incident.Status.OPEN: {
        Incident.Status.ACKNOWLEDGED,
        Incident.Status.INVESTIGATING,
        Incident.Status.RESOLVED,
        Incident.Status.CLOSED,
    },
    Incident.Status.ACKNOWLEDGED: {
        Incident.Status.INVESTIGATING,
        Incident.Status.RESOLVED,
        Incident.Status.CLOSED,
    },
    Incident.Status.INVESTIGATING: {
        Incident.Status.RESOLVED,
        Incident.Status.CLOSED,
    },
    Incident.Status.RESOLVED: {
        Incident.Status.INVESTIGATING,
        Incident.Status.CLOSED,
    },
    Incident.Status.CLOSED: set(),
}

ASSIGNABLE_ROLES = {
    AccountUser.Role.ADMIN,
    AccountUser.Role.MANAGER,
    AccountUser.Role.ENGINEER,
}


def record_incident_activity(
    incident: Incident,
    actor,
    action: str,
    description: str = "",
) -> IncidentActivity:
    """Create an audit trail entry for an incident."""
    return IncidentActivity.objects.create(
        incident=incident,
        actor=actor,
        action=action,
        description=description,
    )


@transaction.atomic
def create_incident(
    *,
    actor,
    title: str,
    service,
    description: str = "",
    priority: str = Incident.Priority.MEDIUM,
    alerts: Optional[Iterable] = None,
    assigned_to=None,
) -> Incident:
    """Create an incident, attach validated alerts, and log initial activity."""
    if assigned_to is not None:
        validate_assignee(assigned_to)

    incident = Incident.objects.create(
        title=title,
        description=description,
        priority=priority,
        service=service,
        assigned_to=assigned_to,
    )

    alert_list = list(alerts) if alerts else []
    if alert_list:
        for alert in alert_list:
            if alert.service_id != service.id:
                raise ValidationError(
                    {"alerts": f"Alert {alert.id} does not belong to service {service.id}."}
                )
        incident.alerts.set(alert_list)

    record_incident_activity(
        incident=incident,
        actor=actor,
        action="CREATED",
        description=f"Incident created for service '{service.name}'.",
    )

    if assigned_to is not None:
        record_incident_activity(
            incident=incident,
            actor=actor,
            action="ASSIGNED",
            description=f"Assigned to {assigned_to.username}.",
        )

    return incident


def validate_assignee(user) -> None:
    """Ensure the assignee is an active team member with an operational role."""
    if not user.is_active:
        raise ValidationError({"assigned_to": "Cannot assign incident to an inactive user."})
    if not (user.is_superuser or user.role in ASSIGNABLE_ROLES):
        raise ValidationError(
            {"assigned_to": f"Users with role '{user.role}' cannot be assigned incidents."}
        )


@transaction.atomic
def transition_incident_status(
    incident: Incident,
    new_status: str,
    actor,
) -> Incident:
    """Validate and apply an incident status transition and record activity."""
    if new_status == incident.status:
        raise ValidationError(
            {"status": f"Incident is already in '{incident.status}' status."}
        )

    allowed = VALID_STATUS_TRANSITIONS.get(incident.status, set())
    if new_status not in allowed:
        raise ValidationError(
            {
                "status": (
                    f"Invalid status transition from '{incident.status}' to '{new_status}'."
                )
            }
        )

    old_status = incident.status
    incident.status = new_status
    update_fields = ["status", "updated_at"]

    if new_status == Incident.Status.RESOLVED:
        incident.resolved_at = timezone.now()
        update_fields.append("resolved_at")
    elif old_status == Incident.Status.RESOLVED and new_status == Incident.Status.INVESTIGATING:
        incident.resolved_at = None
        update_fields.append("resolved_at")

    incident.save(update_fields=update_fields)

    record_incident_activity(
        incident=incident,
        actor=actor,
        action=f"STATUS_{new_status}",
        description=f"Status changed from {old_status} to {new_status}.",
    )
    return incident


@transaction.atomic
def assign_incident(incident: Incident, assignee, actor) -> Incident:
    """Assign an incident to an authorized team member and record activity."""
    validate_assignee(assignee)
    previous = incident.assigned_to
    incident.assigned_to = assignee
    incident.save(update_fields=["assigned_to", "updated_at"])

    prev_label = previous.username if previous else "unassigned"
    record_incident_activity(
        incident=incident,
        actor=actor,
        action="ASSIGNED",
        description=f"Assignment changed from {prev_label} to {assignee.username}.",
    )
    return incident


@transaction.atomic
def update_incident_details(incident: Incident, validated_data: dict, actor) -> Incident:
    """Apply partial updates to an incident, routing status/assignment through lifecycle rules."""
    new_status = validated_data.pop("status", None)
    new_assignee = validated_data.pop("assigned_to", ...)
    alerts = validated_data.pop("alerts", None)

    changed_fields = []
    for field, value in validated_data.items():
        if getattr(incident, field) != value:
            setattr(incident, field, value)
            changed_fields.append(field)

    if changed_fields:
        incident.save(update_fields=changed_fields + ["updated_at"])
        record_incident_activity(
            incident=incident,
            actor=actor,
            action="UPDATED",
            description=f"Updated fields: {', '.join(changed_fields)}.",
        )

    if alerts is not None:
        for alert in alerts:
            if alert.service_id != incident.service_id:
                raise ValidationError(
                    {"alerts": f"Alert {alert.id} does not belong to service {incident.service_id}."}
                )
        incident.alerts.set(alerts)
        record_incident_activity(
            incident=incident,
            actor=actor,
            action="ALERTS_UPDATED",
            description=f"Attached {len(alerts)} alert(s).",
        )

    if new_assignee is not ...:
        if new_assignee is None:
            incident.assigned_to = None
            incident.save(update_fields=["assigned_to", "updated_at"])
            record_incident_activity(
                incident=incident,
                actor=actor,
                action="UNASSIGNED",
                description="Incident unassigned.",
            )
        else:
            assign_incident(incident, new_assignee, actor)

    if new_status is not None and new_status != incident.status:
        transition_incident_status(incident, new_status, actor)

    return incident


@transaction.atomic
def add_incident_comment(incident: Incident, author, message: str) -> IncidentComment:
    """Add a comment to an incident and record an activity entry."""
    comment = IncidentComment.objects.create(
        incident=incident,
        author=author,
        message=message,
    )
    record_incident_activity(
        incident=incident,
        actor=author,
        action="COMMENT_ADDED",
        description="Added a comment.",
    )
    return comment
