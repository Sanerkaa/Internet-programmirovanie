from django.urls import path

from . import views

app_name = "garage"

urlpatterns = [
    path("", views.garage, name="list"),
    path("<int:pk>/remove/", views.garage_remove, name="remove"),
]
