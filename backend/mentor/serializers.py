# pyrefly: ignore[missing-import]
from rest_framework import serializers
from .models import DebugSession, PracticeQuestion

ALLOWED_LANGUAGES = {"auto", "python", "javascript", "java"}
ALLOWED_DIFFICULTIES = {"beginner", "intermediate", "advanced"}


class PracticeQuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PracticeQuestion
        fields = [
            "id",
            "session",
            "difficulty",
            "question",
            "hint",
            "sample_answer",
            "created_at",
        ]
        read_only_fields = ["id", "session", "created_at"]


class SessionCreateSerializer(serializers.Serializer):
    language = serializers.CharField(max_length=30, default="auto")
    code_snippet = serializers.CharField(
        max_length=5000, required=False, allow_blank=True, allow_null=True
    )
    error_message = serializers.CharField(
        max_length=2000, required=False, allow_blank=True, allow_null=True
    )
    question = serializers.CharField(
        max_length=500, required=False, allow_blank=True, allow_null=True
    )

    def validate_language(self, value):
        lang = (value or "auto").strip().lower()
        if lang not in ALLOWED_LANGUAGES:
            raise serializers.ValidationError(
                f"Unsupported language '{value}'. Choose from: auto, python, javascript, java."
            )
        return lang

    def validate(self, attrs):
        code = (attrs.get("code_snippet") or "").strip()
        err = (attrs.get("error_message") or "").strip()
        q = (attrs.get("question") or "").strip()

        if not code and not err and not q:
            raise serializers.ValidationError(
                "At least one of code_snippet, error_message, or question is required."
            )

        attrs["code_snippet"] = code or None
        attrs["error_message"] = err or None
        attrs["question"] = q or None
        return attrs


class SessionPatchSerializer(serializers.Serializer):
    helpful = serializers.BooleanField(required=False, allow_null=True)
    difficulty = serializers.ChoiceField(
        choices=["beginner", "intermediate", "advanced"], required=False
    )

    def validate(self, attrs):
        if "helpful" not in attrs and "difficulty" not in attrs:
            raise serializers.ValidationError(
                "Provide at least one of 'helpful' or 'difficulty' to update."
            )
        return attrs


class DebugSessionListSerializer(serializers.ModelSerializer):
    class Meta:
        model = DebugSession
        fields = [
            "id",
            "title",
            "language",
            "difficulty",
            "question",
            "helpful",
            "created_at",
        ]


class DebugSessionDetailSerializer(serializers.ModelSerializer):
    practice_questions = PracticeQuestionSerializer(many=True, read_only=True)

    class Meta:
        model = DebugSession
        fields = [
            "id",
            "title",
            "language",
            "difficulty",
            "code_snippet",
            "error_message",
            "question",
            "analysis",
            "helpful",
            "created_at",
            "practice_questions",
        ]