from django.db import models
from django.urls import reverse


class Book(models.Model):
    """Вариант 1 — «Библиотека». Карточка книги в фонде библиотеки."""

    title = models.CharField('Название', max_length=200)
    author = models.CharField('Автор', max_length=150)
    year = models.PositiveIntegerField('Год издания')
    genre = models.CharField('Жанр', max_length=100, blank=True)
    is_available = models.BooleanField('В наличии', default=True)

    class Meta:
        verbose_name = 'книга'
        verbose_name_plural = 'книги'
        ordering = ['title']

    def __str__(self):
        return self.title

    def get_absolute_url(self):
        return reverse('book_detail', args=[self.pk])
