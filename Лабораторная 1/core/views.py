from django.http import HttpResponse
from django.urls import reverse_lazy
from django.views.generic import CreateView, DetailView, ListView

from .forms import BookForm
from .models import Book


def home(request):
    """Первое представление из п. 5.2 методички."""
    return HttpResponse(
        '<h1>Hello, Django!</h1>'
        '<p><a href="/books/">Перейти к каталогу книг</a></p>'
    )


class BookListView(ListView):
    model = Book
    template_name = 'core/book_list.html'
    context_object_name = 'books'

    def get_queryset(self):
        queryset = super().get_queryset()
        query = self.request.GET.get('q', '').strip()
        if query:
            queryset = queryset.filter(title__icontains=query)
        return queryset

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['query'] = self.request.GET.get('q', '')
        return context


class BookDetailView(DetailView):
    model = Book
    template_name = 'core/book_detail.html'
    context_object_name = 'book'


class BookCreateView(CreateView):
    """Дополнительное задание (п. 7.4): создание объекта через форму на сайте."""

    model = Book
    form_class = BookForm
    template_name = 'core/book_form.html'
    success_url = reverse_lazy('book_list')
