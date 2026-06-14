import { Injectable } from '@angular/core';
import { UserSession } from './dds-api.service';
import { AtcGradeOption, FieldErrors, OperationTab } from './dds-ui.models';

export interface OperationFormModel {
  user_id: number;
  atc: string;
  newATC: string;
  trip_id: string;
  reason: string;
  driver_no: number | null;
  first_name: string;
  last_name: string;
  plant: string;
  third_party: boolean;
  driver: string;
  destination: string;
  receiver: string;
  grade: string;
  TrxSwapPicking: boolean;
}

@Injectable({ providedIn: 'root' })
export class OperationFormService {
  createDefault(session?: UserSession | null): OperationFormModel {
    return {
      user_id: session?.user_id ?? 0,
      atc: '',
      newATC: '',
      trip_id: '',
      reason: '',
      driver_no: null,
      first_name: '',
      last_name: '',
      plant: session?.currentPlant ?? '',
      third_party: false,
      driver: '',
      destination: '',
      receiver: '',
      grade: '',
      TrxSwapPicking: false
    };
  }

  requiresAtc(tab: OperationTab): boolean {
    return !['trip', 'manualDriver'].includes(tab);
  }

  showTripId(tab: OperationTab): boolean {
    return ['swap', 'online', 'trip'].includes(tab);
  }

  sanitizeOnlineTripId(value: string): string {
    return value.replace(/\D/g, '').slice(0, 10);
  }

  validate(tab: OperationTab, form: OperationFormModel, atcGrades: AtcGradeOption[]): FieldErrors {
    const errors: FieldErrors = {};

    if (this.requiresAtc(tab) && !form.atc.trim()) {
      errors.atc = 'Enter the ATC number.';
    }

    if (tab === 'swap') {
      if (!form.newATC.trim()) {
        errors.newATC = 'Enter the destination ATC number.';
      }

      if (!form.reason.trim()) {
        errors.reason = 'Enter the reason for the swap.';
      }
    }

    if (this.showTripId(tab)) {
      if (!form.trip_id.trim()) {
        errors.trip_id = tab === 'online' ? 'Enter the online trip ID.' : 'Enter the trip ID.';
      } else if (tab === 'online' && !/^\d{1,10}$/.test(form.trip_id.trim())) {
        errors.trip_id = 'Online Trip ID must contain only numbers and must not be more than 10 digits.';
      }
    }

    if (tab === 'manualDriver') {
      if (!Number.isInteger(Number(form.driver_no)) || Number(form.driver_no) <= 0) {
        errors.driver_no = 'Driver number must be a positive whole number.';
      }

      if (!this.hasValidName(form.first_name)) {
        errors.first_name = 'Use letters and spaces only.';
      }

      if (!this.hasValidName(form.last_name)) {
        errors.last_name = 'Use letters and spaces only.';
      }

      if (!form.plant.trim()) {
        errors.plant = 'Enter the plant.';
      }
    }

    if (tab === 'driver' && !form.driver.trim()) {
      errors.driver = 'Enter the new driver.';
    }

    if (tab === 'destination' && !form.destination.trim()) {
      errors.destination = 'Enter the new destination.';
    }

    if (tab === 'receiver' && !form.receiver.trim()) {
      errors.receiver = 'Enter the receiver.';
    }

    if (tab === 'grade' && !atcGrades.some((grade) => grade.value === form.grade)) {
      errors.grade = 'Select one of the approved ATC grades.';
    }

    return errors;
  }

  private hasValidName(value: string): boolean {
    return /^[A-Za-z ]+$/.test(value.trim());
  }
}
