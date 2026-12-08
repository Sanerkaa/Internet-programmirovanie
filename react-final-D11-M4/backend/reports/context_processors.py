from .access import can_view_reports


def reports(request):
    """Показывать ли ссылку «Отчёты» в шапке."""
    return {"can_view_reports": can_view_reports(request.user)}
