# pyrefly: ignore[missing-import]
from django.db import transaction
# pyrefly: ignore[missing-import]
from django.shortcuts import get_object_or_404
# pyrefly: ignore[missing-import]
from rest_framework import status
# pyrefly: ignore[missing-import]
from rest_framework.response import Response
# pyrefly: ignore[missing-import]
from rest_framework.views import APIView

from .models import DebugSession, PracticeQuestion
from .serializers import (
    ALLOWED_DIFFICULTIES,
    ALLOWED_LANGUAGES,
    DebugSessionDetailSerializer,
    DebugSessionListSerializer,
    PracticeQuestionSerializer,
    SessionCreateSerializer,
    SessionPatchSerializer,
)
from .services import LLMServiceError, analyze_submission, generate_practice_questions


class SessionListCreateView(APIView):
    def get(self, request):
        queryset = DebugSession.objects.all()

        language = (request.query_params.get("language") or "").strip().lower()
        difficulty = (request.query_params.get("difficulty") or "").strip().lower()

        if language and language != "all":
            if language not in ALLOWED_LANGUAGES - {"auto"}:
                return Response(
                    {"detail": "Invalid language filter."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(language=language)

        if difficulty and difficulty != "all":
            if difficulty not in ALLOWED_DIFFICULTIES:
                return Response(
                    {"detail": "Invalid difficulty filter."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = queryset.filter(difficulty=difficulty)

        serializer = DebugSessionListSerializer(queryset, many=True)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = SessionCreateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        validated = serializer.validated_data
        try:
            result = analyze_submission(
                language=validated["language"],
                code_snippet=validated["code_snippet"],
                error_message=validated["error_message"],
                question=validated["question"],
            )
        except LLMServiceError as exc:
            return Response(
                {"detail": f"AI analysis failed: {exc}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        session = DebugSession.objects.create(
            title=result["title"],
            language=result["language"],
            difficulty=result["difficulty"],
            code_snippet=validated["code_snippet"],
            error_message=validated["error_message"],
            question=validated["question"],
            analysis=result["analysis"],
        )

        detail = DebugSessionDetailSerializer(session)
        return Response(detail.data, status=status.HTTP_201_CREATED)


class SessionDetailView(APIView):
    def get(self, request, pk: int):
        session = get_object_or_404(DebugSession.objects.prefetch_related("practice_questions"), pk=pk)
        return Response(DebugSessionDetailSerializer(session).data, status=status.HTTP_200_OK)

    def patch(self, request, pk: int):
        session = get_object_or_404(DebugSession, pk=pk)
        serializer = SessionPatchSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        data = serializer.validated_data
        if "helpful" in data:
            session.helpful = data["helpful"]
        if "difficulty" in data:
            session.difficulty = data["difficulty"]
        session.save()

        return Response(DebugSessionDetailSerializer(session).data, status=status.HTTP_200_OK)

    def delete(self, request, pk: int):
        session = get_object_or_404(DebugSession, pk=pk)
        session.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SessionPracticeGenerateView(APIView):
    def post(self, request, pk: int):
        session = get_object_or_404(DebugSession, pk=pk)
        try:
            questions_data = generate_practice_questions(session)
        except LLMServiceError as exc:
            return Response(
                {"detail": f"Practice generation failed: {exc}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        with transaction.atomic():
            created = [
                PracticeQuestion.objects.create(
                    session=session,
                    difficulty=item["difficulty"],
                    question=item["question"],
                    hint=item["hint"],
                    sample_answer=item["sample_answer"],
                )
                for item in questions_data
            ]

        return Response(
            PracticeQuestionSerializer(created, many=True).data,
            status=status.HTTP_201_CREATED,
        )