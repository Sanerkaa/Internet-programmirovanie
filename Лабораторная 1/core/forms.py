from django import forms

from .models import Book


class BookForm(forms.ModelForm):
    """Форма добавления книги с сайта (п. 7.4 — дополнительное задание)."""

    class Meta:
        model = Book
        fields = ['title', 'author', 'year', 'genre', 'is_available']
        widgets = {
            'title': forms.TextInput(attrs={'placeholder': 'Преступление и наказание'}),
            'author': forms.TextInput(attrs={'placeholder': 'Фёдор Достоевский'}),
            'year': forms.NumberInput(attrs={'min': 1450, 'max': 2100}),
            'genre': forms.TextInput(attrs={'placeholder': 'Роман'}),
        }

    def clean_year(self):
        year = self.cleaned_data['year']
        if year < 1450:
            raise forms.ValidationError('Книгопечатание началось около 1450 года.')
        return year
