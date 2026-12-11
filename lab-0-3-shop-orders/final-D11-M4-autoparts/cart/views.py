from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from catalog.models import Part

from .cart import Cart
from .forms import CartAddForm


@require_POST
def cart_add(request, part_id):
    part = get_object_or_404(Part, pk=part_id, is_active=True)
    form = CartAddForm(request.POST)
    if not form.is_valid():
        messages.error(request, "Укажите количество от 1 до 99.")
        return redirect(part)

    cart = Cart(request)
    quantity = form.cleaned_data["quantity"]
    replace = form.cleaned_data["replace"]
    requested = quantity if replace else cart.get_quantity(part) + quantity
    in_cart = cart.add(part, quantity, replace=replace)

    if in_cart == 0:
        messages.error(request, f"Запчасти «{part.name}» нет в наличии.")
    elif in_cart < requested:
        messages.warning(request, f"На складе только {part.stock} шт. «{part.name}».")
    else:
        messages.success(request, f"«{part.name}»: в корзине {in_cart} шт.")
    return redirect("cart:detail")


@require_POST
def cart_remove(request, part_id):
    part = get_object_or_404(Part, pk=part_id)
    Cart(request).remove(part)
    messages.info(request, f"«{part.name}» удалена из корзины.")
    return redirect("cart:detail")


def cart_detail(request):
    lines = Cart(request).lines()
    context = {
        "lines": lines,
        "total": sum(line.total for line in lines),
    }
    return render(request, "cart/detail.html", context)
