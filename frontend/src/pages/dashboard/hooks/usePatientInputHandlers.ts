import type { ChangeEvent } from 'react';

type Setter = (value: number | '') => void;

function createIntegerInputHandler(setValue: Setter) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (!value) setValue('');
    else {
      const number = Number(value);
      setValue(Number.isInteger(number) ? number : '');
    }
  };
}

export function usePatientInputHandlers(setAge: Setter, setDvtYear: Setter) {
  return {
    handleAgeChange: createIntegerInputHandler(setAge),
    handleDvtYearChange: createIntegerInputHandler(setDvtYear),
  };
}
