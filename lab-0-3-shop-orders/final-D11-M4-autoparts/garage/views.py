from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from .forms import GarageCarForm


@login_required
def garage(request):
    if request.method == "POST":
        form = GarageCarForm(request.POST, user=request.user)
        if form.is_valid():
            car = form.save()
            messages.success(request, f"«{car}» добавлен в гараж.")
            return redirect("garage:list")
    else:
        form = GarageCarForm(user=request.user)
    cars = request.user.garage_cars.select_related("car_model__make")
    return render(request, "garage/garage.html", {"cars": cars, "form": form})


@login_required
@require_POST
def garage_remove(request, pk):
    car = get_object_or_404(request.user.garage_cars, pk=pk)
    car.delete()
    messages.info(request, f"«{car}» удалён из гаража.")
    return redirect("garage:list")
