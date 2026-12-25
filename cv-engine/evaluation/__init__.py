"""Ground-truth conflict evaluation and explainability verification utilities."""

from .conflict_evaluator import (
    ConflictEvalMetrics,
    GroundTruthConflict,
    PredictedConflict,
    evaluate_conflicts,
    verify_explanation_consistency,
)

__all__ = [
    "ConflictEvalMetrics",
    "GroundTruthConflict",
    "PredictedConflict",
    "evaluate_conflicts",
    "verify_explanation_consistency",
]
