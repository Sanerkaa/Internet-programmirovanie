from django.contrib import admin

from .models import Book


@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ('title', 'author', 'year', 'genre', 'is_available')
    list_filter = ('is_available', 'genre')
    search_fields = ('title', 'author')
    list_editable = ('is_available',)
    ordering = ('title',)
