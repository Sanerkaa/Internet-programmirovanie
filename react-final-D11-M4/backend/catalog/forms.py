from django import forms

from .models import CarMake, CarModel

# значение параметра ?sort= : (поле для order_by, подпись в списке)
SORT_OPTIONS = {
    "name": ("name", "По названию"),
    "cheap": ("price", "Сначала дешёвые"),
    "expensive": ("-price", "Сначала дорогие"),
    "new": ("-created_at", "Сначала новые"),
}


class CarFilterForm(forms.Form):
    """Фильтр каталога по автомобилю: марка → модель → год выпуска."""

    make = forms.ModelChoiceField(
        CarMake.objects.all(), required=False, empty_label="Любая марка", label="Марка"
    )
    model = forms.ModelChoiceField(
        CarModel.objects.select_related("make"),
        required=False,
        empty_label="Любая модель",
        label="Модель",
    )
    year = forms.IntegerField(required=False, min_value=1950, max_value=2100, label="Год")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        make_id = self.data.get("make")
        if make_id and make_id.isdigit():
            self.fields["model"].queryset = self.fields["model"].queryset.filter(make_id=make_id)
        for name, field in self.fields.items():
            css = "form-select form-select-sm" if name != "year" else "form-control form-control-sm"
            field.widget.attrs["class"] = css
        self.fields["year"].widget.attrs["placeholder"] = "Год"

    def car_models(self):
        """Модели автомобилей под выбранные условия или None, если фильтр не задан."""
        self.is_valid()
        data = self.cleaned_data
        make, model, year = data.get("make"), data.get("model"), data.get("year")
        if not (make or model or year):
            return None
        models = CarModel.objects.all()
        if make:
            models = models.filter(make=make)
        if model:
            models = models.filter(pk=model.pk)
        if year:
            models = models.filter(year_from__lte=year, year_to__gte=year)
        return models
