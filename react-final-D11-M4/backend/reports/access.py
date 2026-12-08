from accounts.permissions import MANAGERS_GROUP, is_manager

__all__ = ["MANAGERS_GROUP", "can_view_reports"]


def can_view_reports(user):
    """Отчёты доступны группе «Менеджеры» и администратору."""
    return is_manager(user)
