from datetime import timedelta

from django import forms
from django.utils import timezone

DEFAULT_PERIOD_DAYS = 30

# <input type="date"> понимает только формат ГГГГ-ММ-ДД, а не локальный дд.мм.гггг
DATE_WIDGET = forms.DateInput(format="%Y-%m-%d", attrs={"type": "date"})


class PeriodForm(forms.Form):
    date_from = forms.DateField(label="С", widget=DATE_WIDGET)
    date_to = forms.DateField(label="По", widget=DATE_WIDGET)

    def __init__(self, data=None):
        today = timezone.localdate()
        if not data or not any(data.get(name) for name in ("date_from", "date_to")):
            data = {
                "date_from": today - timedelta(days=DEFAULT_PERIOD_DAYS - 1),
                "date_to": today,
            }
        super().__init__(data)
        for field in self.fields.values():
            field.widget.attrs["class"] = "form-control form-control-sm"

    def clean(self):
        cleaned_data = super().clean()
        date_from, date_to = cleaned_data.get("date_from"), cleaned_data.get("date_to")
        if date_from and date_to and date_from > date_to:
            raise forms.ValidationError("Дата «с» не может быть позже даты «по».")
        return cleaned_data
