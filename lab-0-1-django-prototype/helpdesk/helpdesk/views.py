from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, render

from .models import Ticket


def visible_tickets(user):
    """Заявки, которые пользователь имеет право видеть."""
    tickets = Ticket.objects.select_related("category", "assignee", "created_by")
    if user.has_perm("helpdesk.change_ticket"):
        return tickets
    return tickets.filter(created_by=user)


def hello(request):
    return HttpResponse("Привет! Это учёт заявок ИТ-отдела.")


@login_required
def ticket_list(request):
    tickets = visible_tickets(request.user).order_by("-created_at")
    return render(request, "helpdesk/ticket_list.html", {"tickets": tickets})


@login_required
def ticket_detail(request, pk):
    ticket = get_object_or_404(visible_tickets(request.user), pk=pk)
    return render(request, "helpdesk/ticket_detail.html", {"ticket": ticket})
