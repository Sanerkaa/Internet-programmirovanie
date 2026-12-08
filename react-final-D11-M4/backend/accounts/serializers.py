from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import User
from .permissions import is_manager


class UserSerializer(serializers.ModelSerializer):
    is_manager = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "is_manager"]
        read_only_fields = ["id", "username"]

    def get_is_manager(self, user) -> bool:
        return is_manager(user)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, style={"input_type": "password"})

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "password"]

    def validate(self, attrs):
        # те же валидаторы паролей, что и на сайте; учитывают сходство с логином
        profile = {key: value for key, value in attrs.items() if key != "password"}
        try:
            validate_password(attrs["password"], User(**profile))
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": list(error.messages)})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)
