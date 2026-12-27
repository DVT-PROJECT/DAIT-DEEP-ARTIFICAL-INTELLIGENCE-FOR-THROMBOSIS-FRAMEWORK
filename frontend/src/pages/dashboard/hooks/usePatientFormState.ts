import { useState } from 'react';
import type { ScannerCaptureSession } from '../../../lib/scannerCapture';

export function usePatientFormState(storageKey: string, scannerSession: ScannerCaptureSession | null) {
  const [restoredPatient] = useState<Record<string, unknown> | null>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) as Record<string, unknown> : null;
    } catch {
      return null;
    }
  });
  const [patientName, setPatientName] = useState(typeof restoredPatient?.full_name === 'string' ? restoredPatient.full_name : '');
  const [patientAge, setPatientAge] = useState<number | ''>(
    typeof restoredPatient?.age === 'number' ? restoredPatient.age : '',
  );
  const [patientSex, setPatientSex] = useState(
    restoredPatient?.sex === 'F' || restoredPatient?.sex === 'M' ? String(restoredPatient.sex) : '',
  );
  const [patientCreateAttempted, setPatientCreateAttempted] = useState(false);
  const [patientValidationMessages, setPatientValidationMessages] = useState<string[]>([]);
  const [heightCm, setHeightCm] = useState<number | ''>(
    typeof restoredPatient?.height_cm === 'number' ? restoredPatient.height_cm : '',
  );
  const [heightUnit, setHeightUnit] = useState<'ft' | 'in'>(
    restoredPatient?.height_unit === 'in' ? 'in' : 'ft',
  );
  const [weightKg, setWeightKg] = useState<number | ''>(
    typeof restoredPatient?.weight_kg === 'number' ? restoredPatient.weight_kg : '',
  );
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>(
    restoredPatient?.weight_unit === 'lb' ? 'lb' : 'kg',
  );
  const [dvtYear, setDvtYear] = useState<number | ''>(
    typeof restoredPatient?.dvt_year === 'number' ? restoredPatient.dvt_year : '',
  );
  const [notes, setNotes] = useState(typeof restoredPatient?.notes === 'string' ? restoredPatient.notes : '');
  const [patientId, setPatientId] = useState<number | null>(() => (
    typeof restoredPatient?.id === 'number' ? restoredPatient.id : scannerSession?.patientId ?? null
  ));
  return {
    restoredPatient, patientName, setPatientName, patientAge, setPatientAge, patientSex, setPatientSex,
    patientCreateAttempted, setPatientCreateAttempted, patientValidationMessages, setPatientValidationMessages,
    heightCm, setHeightCm, heightUnit, setHeightUnit, weightKg, setWeightKg, weightUnit, setWeightUnit,
    dvtYear, setDvtYear, notes, setNotes, patientId, setPatientId,
  };
}
