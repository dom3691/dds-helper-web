import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { DdsApiService, HelperResponse } from './dds-api.service';
import { OperationTab } from './dds-ui.models';
import { OperationFormModel } from './operation-form.service';

@Injectable({ providedIn: 'root' })
export class OperationRequestService {
  constructor(private readonly api: DdsApiService) {}

  submit(tab: OperationTab, form: OperationFormModel): Observable<HelperResponse> {
    const base = { atc: form.atc, user_id: form.user_id };

    switch (tab) {
      case 'swap':
        return this.api.doATCSwap({
          ...base,
          newATC: form.newATC,
          trip_id: form.trip_id,
          reason: form.reason,
          TrxSwapPicking: form.TrxSwapPicking
        });
      case 'manualDriver':
        return this.api.addDriverManually({
          driver_no: Number(form.driver_no),
          first_name: form.first_name,
          last_name: form.last_name,
          plant: form.plant,
          third_party: form.third_party,
          user_id: form.user_id
        });
      case 'driver':
        return this.api.doUpdateDriver({ ...base, driver: form.driver });
      case 'destination':
        return this.api.doUpdateDestination({ ...base, destination: form.destination });
      case 'online':
        return this.api.addOnlineTrip({ ...base, trip: form.trip_id });
      case 'receiver':
        return this.api.doUpdateReceiver({ ...base, receiver: form.receiver });
      case 'trip':
        return this.api.doUpdateTrip({ trip: form.trip_id, user_id: form.user_id });
      case 'grade':
        return this.api.doChangeATCGrade({ ...base, grade: form.grade });
      case 'repush':
        return this.api.doUpdateOfflineTripTForRepush(base);
      case 'molasses':
        return this.api.doUpdateMolasses(base);
      case 'removeTrip':
        return this.api.doRemoveTripIDForCTES(base);
      case 'gate':
        return this.api.doFetchATCDetailsGate(base);
      case 'archive':
        return this.api.doFetchATcForArchiveDetails(base);
      case 'tare':
        return this.api.doFetchATcForTareChangeDetails(base);
      case 'quantity':
        return this.api.doFetchATCDetailsForQuantityUpdate(base);
      case 'gross':
        return this.api.doFetchATcForGrossModif(base);
      case 'fetch':
      default:
        return this.api.doFetchATCDetails(base);
    }
  }
}
