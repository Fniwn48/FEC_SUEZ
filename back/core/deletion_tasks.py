"""Suppression en cascade SIREN/BU avec suivi de progression (mémoire partagée).

Après suppression d'une liaison ``SirenBusinessUnit`` et de ses fichiers FEC :

* si le SIREN n'a plus aucune BU associée → suppression du ``Siren`` ;
* si la BU n'est plus associée à aucun SIREN → suppression de la ``BusinessUnit``.
"""

from __future__ import annotations

import threading
import uuid
from typing import Any

from django.core.files.storage import default_storage
from django.db import close_old_connections

from .models import FECFile, SirenBusinessUnit

_PROGRESS: dict[str, dict[str, Any]] = {}
_PROGRESS_LOCK = threading.Lock()


def get_delete_progress(task_id: str) -> dict[str, Any] | None:
    with _PROGRESS_LOCK:
        return _PROGRESS.get(task_id)


def _set_progress(task_id: str, data: dict[str, Any]) -> None:
    with _PROGRESS_LOCK:
        _PROGRESS[task_id] = data


def _progress_payload(
    *,
    status: str,
    total_steps: int,
    completed_steps: int,
    current_step_label: str,
    siren: str = "",
    bu_name: str = "",
    fec_files_deleted: int = 0,
    error: str | None = None,
) -> dict[str, Any]:
    percent = 0
    if total_steps > 0:
        percent = min(100, int(completed_steps / total_steps * 100))
    if status == "completed":
        percent = 100
    return {
        "status": status,
        "total_steps": total_steps,
        "completed_steps": completed_steps,
        "progress_percent": percent,
        "current_step_label": current_step_label,
        "siren": siren,
        "bu_name": bu_name,
        "fec_files_deleted": fec_files_deleted,
        "error": error,
    }


def _orphan_cleanup_steps(siren_id, business_unit_id) -> int:
    """Nombre d'étapes de nettoyage (SIREN et/ou BU orphelins) après la liaison."""
    steps = 0
    if SirenBusinessUnit.objects.filter(siren_id=siren_id).count() == 1:
        steps += 1
    if SirenBusinessUnit.objects.filter(business_unit_id=business_unit_id).count() == 1:
        steps += 1
    return steps


def compute_cascade_delete_steps(fec_count: int, siren_id, business_unit_id) -> int:
    """Calcule le nombre total d'étapes d'une suppression en cascade."""
    return fec_count * 2 + 1 + _orphan_cleanup_steps(siren_id, business_unit_id)


def execute_cascade_delete(task_id: str, sbu_id: str) -> None:
    """Supprime les fichiers FEC, la liaison SIREN/BU puis les entités orphelines."""
    close_old_connections()
    try:
        sbu = SirenBusinessUnit.objects.select_related(
            "siren", "business_unit"
        ).get(pk=sbu_id)
        siren_obj = sbu.siren
        bu_obj = sbu.business_unit
        siren_value = siren_obj.siren
        bu_name = bu_obj.name
        fec_files = list(
            FECFile.objects.filter(siren_business_unit=sbu).order_by("created_at")
        )
        total_steps = compute_cascade_delete_steps(
            len(fec_files), siren_obj.pk, bu_obj.pk
        )

        _set_progress(
            task_id,
            _progress_payload(
                status="in_progress",
                total_steps=total_steps,
                completed_steps=0,
                current_step_label="Préparation de la suppression…",
                siren=siren_value,
                bu_name=bu_name,
            ),
        )

        deleted_count = 0
        step = 0
        for index, fec_file in enumerate(fec_files, start=1):
            step += 1
            _set_progress(
                task_id,
                _progress_payload(
                    status="in_progress",
                    total_steps=total_steps,
                    completed_steps=step - 1,
                    current_step_label=(
                        f"Suppression du blob Azure — {fec_file.filename} "
                        f"({index}/{len(fec_files)})"
                    ),
                    siren=siren_value,
                    bu_name=bu_name,
                    fec_files_deleted=deleted_count,
                ),
            )
            try:
                if fec_file.blob_path:
                    default_storage.delete(fec_file.blob_path)
            except Exception:  # pragma: no cover - dépend du backend Azure
                pass

            step += 1
            _set_progress(
                task_id,
                _progress_payload(
                    status="in_progress",
                    total_steps=total_steps,
                    completed_steps=step - 1,
                    current_step_label=(
                        f"Suppression en base — {fec_file.filename} "
                        f"({index}/{len(fec_files)})"
                    ),
                    siren=siren_value,
                    bu_name=bu_name,
                    fec_files_deleted=deleted_count,
                ),
            )
            fec_file.delete()
            deleted_count += 1
            _set_progress(
                task_id,
                _progress_payload(
                    status="in_progress",
                    total_steps=total_steps,
                    completed_steps=step,
                    current_step_label=(
                        f"Fichier {fec_file.filename} supprimé "
                        f"({index}/{len(fec_files)})"
                    ),
                    siren=siren_value,
                    bu_name=bu_name,
                    fec_files_deleted=deleted_count,
                ),
            )

        step += 1
        _set_progress(
            task_id,
            _progress_payload(
                status="in_progress",
                total_steps=total_steps,
                completed_steps=step - 1,
                current_step_label="Suppression de la liaison SIREN / BU…",
                siren=siren_value,
                bu_name=bu_name,
                fec_files_deleted=deleted_count,
            ),
        )
        sbu.delete()

        if not SirenBusinessUnit.objects.filter(siren_id=siren_obj.pk).exists():
            step += 1
            _set_progress(
                task_id,
                _progress_payload(
                    status="in_progress",
                    total_steps=total_steps,
                    completed_steps=step - 1,
                    current_step_label=f"Suppression du SIREN orphelin {siren_value}…",
                    siren=siren_value,
                    bu_name=bu_name,
                    fec_files_deleted=deleted_count,
                ),
            )
            siren_obj.delete()

        if BusinessUnit.objects.filter(pk=bu_obj.pk).exists():
            if not SirenBusinessUnit.objects.filter(business_unit_id=bu_obj.pk).exists():
                step += 1
                _set_progress(
                    task_id,
                    _progress_payload(
                        status="in_progress",
                        total_steps=total_steps,
                        completed_steps=step - 1,
                        current_step_label=f"Suppression de la BU orpheline {bu_name}…",
                        siren=siren_value,
                        bu_name=bu_name,
                        fec_files_deleted=deleted_count,
                    ),
                )
                bu_obj.delete()

        _set_progress(
            task_id,
            _progress_payload(
                status="completed",
                total_steps=total_steps,
                completed_steps=total_steps,
                current_step_label="Suppression terminée",
                siren=siren_value,
                bu_name=bu_name,
                fec_files_deleted=deleted_count,
            ),
        )
    except SirenBusinessUnit.DoesNotExist:
        _set_progress(
            task_id,
            _progress_payload(
                status="failed",
                total_steps=1,
                completed_steps=0,
                current_step_label="Erreur",
                error="Liaison SIREN / Business Unit introuvable.",
            ),
        )
    except Exception as exc:  # pragma: no cover
        existing = get_delete_progress(task_id) or {}
        _set_progress(
            task_id,
            _progress_payload(
                status="failed",
                total_steps=existing.get("total_steps", 1),
                completed_steps=existing.get("completed_steps", 0),
                current_step_label="Erreur lors de la suppression",
                siren=existing.get("siren", ""),
                bu_name=existing.get("bu_name", ""),
                fec_files_deleted=existing.get("fec_files_deleted", 0),
                error=str(exc),
            ),
        )
    finally:
        close_old_connections()


def _run_cascade_delete_in_thread(task_id: str, sbu_id: str) -> None:
    close_old_connections()
    execute_cascade_delete(task_id, sbu_id)


def start_cascade_delete(sbu_id: str) -> tuple[str, dict[str, Any]]:
    """Démarre une suppression asynchrone et retourne (task_id, état initial)."""
    sbu = SirenBusinessUnit.objects.select_related(
        "siren", "business_unit"
    ).get(pk=sbu_id)
    fec_count = FECFile.objects.filter(siren_business_unit=sbu).count()
    total_steps = compute_cascade_delete_steps(
        fec_count, sbu.siren_id, sbu.business_unit_id
    )
    task_id = str(uuid.uuid4())
    initial = _progress_payload(
        status="pending",
        total_steps=total_steps,
        completed_steps=0,
        current_step_label="Démarrage de la suppression…",
        siren=sbu.siren.siren,
        bu_name=sbu.business_unit.name,
    )
    _set_progress(task_id, initial)
    thread = threading.Thread(
        target=_run_cascade_delete_in_thread,
        args=(task_id, str(sbu_id)),
        daemon=True,
    )
    thread.start()
    return task_id, initial
