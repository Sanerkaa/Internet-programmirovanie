from django.http import HttpResponse
from django.shortcuts import get_object_or_404, render

from .models import Ticket


def hello(request):
    return HttpResponse("Привет! Это учёт заявок ИТ-отдела.")


def ticket_list(request):
    tickets = Ticket.objects.select_related("category", "assignee").order_by("-created_at")
    return render(request, "helpdesk/ticket_list.html", {"tickets": tickets})


def ticket_detail(request, pk):
    ticket = get_object_or_404(Ticket, pk=pk)
    return render(request, "helpdesk/ticket_detail.html", {"ticket": ticket})
