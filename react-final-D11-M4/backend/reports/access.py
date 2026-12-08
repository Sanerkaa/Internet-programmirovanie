MANAGERS_GROUP = "Менеджеры"


def can_view_reports(user):
    """Отчёты доступны группе «Менеджеры» и администратору."""
    if not user.is_authenticated:
        return False
    return user.is_superuser or user.groups.filter(name=MANAGERS_GROUP).exists()
