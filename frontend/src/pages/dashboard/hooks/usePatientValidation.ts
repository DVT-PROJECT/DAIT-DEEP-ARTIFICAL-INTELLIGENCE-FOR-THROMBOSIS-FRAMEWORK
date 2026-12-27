import { useMemo } from 'react';
import { CM_PER_FOOT, CM_PER_INCH, KG_PER_POUND, MAX_PATIENT_HEIGHT_CM } from '../constants';

type Props = {
  patientName: string;
  patientAge: number | '';
  patientSex: string;
  heightCm: number | '';
  heightUnit: 'ft' | 'in';
  weightKg: number | '';
  weightUnit: 'kg' | 'lb';
  dvtYear: number | '';
  notes: string;
};

const MAX_PATIENT_NAME_LENGTH = 10;

export function usePatientValidation({
  patientName, patientAge, patientSex, heightCm, heightUnit, weightKg, weightUnit, dvtYear, notes,
}: Props) {
  const trimmedPatientName = patientName.trim().replace(/\s+/g, ' ');
  const isPatientNameTooLong = trimmedPatientName.length > MAX_PATIENT_NAME_LENGTH;
  const isPatientNameValid = /^[\p{L}][\p{L}\p{M} .'-]*$/u.test(trimmedPatientName)
    && trimmedPatientName.length >= 2 && !isPatientNameTooLong;
  const isPatientAgeValid = typeof patientAge === 'number' && patientAge >= 1 && patientAge <= 120;
  const isPatientSexValid = patientSex === 'F' || patientSex === 'M';
  const isOptionalMeasurementValid = (value: number | '', min: number, max: number) => (
    value === '' || (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max)
  );
  const isHeightValid = heightCm !== '' && isOptionalMeasurementValid(heightCm, 30, MAX_PATIENT_HEIGHT_CM);
  const isWeightValid = weightKg !== '' && isOptionalMeasurementValid(weightKg, 1, 350);
  const heightUnitInCm = heightUnit === 'ft' ? CM_PER_FOOT : CM_PER_INCH;
  const heightInputValue = heightCm === '' ? '' : Number((heightCm / heightUnitInCm).toFixed(2));
  const heightDisplayPrecision = heightUnit === 'ft' ? 2 : 1;
  const weightUnitInKg = weightUnit === 'lb' ? KG_PER_POUND : 1;
  const weightInputValue = weightKg === '' ? '' : Number((weightKg / weightUnitInKg).toFixed(1));
  const heightMin = 30 / heightUnitInCm;
  const heightMax = MAX_PATIENT_HEIGHT_CM / heightUnitInCm;
  const weightMin = 1 / weightUnitInKg;
  const weightMax = 350 / weightUnitInKg;
  const areMeasurementsValid = isHeightValid && isWeightValid;
  const currentYear = new Date().getFullYear();
  const isDvtYearValid = dvtYear === '' || (
    typeof dvtYear === 'number' && Number.isInteger(dvtYear)
      && dvtYear >= 1900 && dvtYear <= currentYear
  );
  const isNotesValid = notes.trim().length > 0;
  const canCreatePatient = useMemo(() => (
    isPatientNameValid && isPatientAgeValid && isPatientSexValid && isDvtYearValid
      && areMeasurementsValid && isNotesValid
  ), [isPatientNameValid, isPatientAgeValid, isPatientSexValid, isDvtYearValid, areMeasurementsValid, isNotesValid]);
  return {
    trimmedPatientName, maxPatientNameLength: MAX_PATIENT_NAME_LENGTH,
    isPatientNameTooLong, isPatientNameValid, isPatientAgeValid, isPatientSexValid,
    isOptionalMeasurementValid, isHeightValid, isWeightValid, heightUnitInCm,
    heightInputValue, heightDisplayPrecision, weightUnitInKg, weightInputValue,
    heightMin, heightMax, weightMin, weightMax, areMeasurementsValid, currentYear,
    isDvtYearValid, isNotesValid, canCreatePatient,
  };
}
