from rest_framework.permissions import BasePermission

MANAGERS_GROUP = "Менеджеры"


def is_manager(user):
    """Персонал магазина: группа «Менеджеры» или администратор."""
    return user.is_authenticated and (
        user.is_superuser or user.groups.filter(name=MANAGERS_GROUP).exists()
    )


class IsManager(BasePermission):
    """Доступ к рабочему месту персонала. Покупателю — 403."""

    message = "Раздел доступен только менеджерам магазина."

    def has_permission(self, request, view):
        return is_manager(request.user)
