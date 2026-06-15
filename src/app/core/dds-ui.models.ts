import { ApprovalRequest } from './dds-api.service';

export type OperationTab =
  | 'swap'
  | 'manualDriver'
  | 'driver'
  | 'destination'
  | 'online'
  | 'receiver'
  | 'trip'
  | 'grade'
  | 'repush'
  | 'molasses'
  | 'removeTrip'
  | 'fetch'
  | 'gate'
  | 'archive'
  | 'tare'
  | 'quantity'
  | 'gross';

export type WorkspaceSection = 'operations' | 'reports' | 'approvals';
export type ConfirmationKind = 'operation' | 'approval';

export type FieldErrors = Partial<Record<
  | 'atc'
  | 'newATC'
  | 'trip_id'
  | 'reason'
  | 'driver_no'
  | 'first_name'
  | 'last_name'
  | 'plant'
  | 'driver'
  | 'destination'
  | 'receiver'
  | 'grade',
  string
>>;

export interface ConfirmationDialog {
  kind: ConfirmationKind;
  title: string;
  message: string;
  confirmText: string;
  tone: 'navy' | 'danger';
  approval?: ApprovalRequest;
  approve?: boolean;
  comment?: string;
}

export interface NavItem {
  label: string;
  icon: string;
  section: WorkspaceSection;
  checkerOnly?: boolean;
}

export interface KpiCard {
  title: string;
  value: string | null;
  delta: string | null;
  tone: 'navy' | 'red' | 'accent' | 'blue';
  icon: string;
}

export interface OperationGuidance {
  title: string;
  summary: string;
  notes: string[];
}

export interface OperationTabDefinition {
  id: OperationTab;
  label: string;
  roles?: number[];
  checkerOnly?: boolean;
}

export interface AtcGradeOption {
  label: string;
  value: string;
}

export const OPERATION_TABS: OperationTabDefinition[] = [
  { id: 'swap', label: 'ATC Swap', roles: [1, 4] },
  { id: 'manualDriver', label: 'Add Driver Manually', roles: [1, 3, 4] },
  { id: 'driver', label: 'Update Driver', roles: [1, 3, 4] },
  { id: 'destination', label: 'Update Destination', roles: [1, 3, 4] },
  { id: 'online', label: 'Add Online Trip', roles: [1, 3, 4] },
  { id: 'receiver', label: 'Update Receiver', roles: [1, 3, 4] },
  { id: 'trip', label: 'Update Trip', roles: [1, 3, 4] },
  { id: 'grade', label: 'Change ATC Grade', roles: [1, 3, 4] },
  { id: 'repush', label: 'SEND TO POSTING-ERRORS', roles: [1, 3, 4] },
  { id: 'molasses', label: 'Update Molasses', roles: [1, 3, 4] },
  { id: 'removeTrip', label: 'Remove Trip ID', roles: [1, 3, 4] },
  { id: 'fetch', label: 'Fetch ATC', roles: [1, 3, 4] },
  { id: 'gate', label: 'Gate Details', roles: [1, 4, 3009, 3010] },
  { id: 'archive', label: 'Archive Details', roles: [1, 4] },
  { id: 'tare', label: 'Tare Change', roles: [1, 4, 3008], checkerOnly: true },
  { id: 'quantity', label: 'Quantity Update', roles: [1, 4] },
  { id: 'gross', label: 'Gross Modify', roles: [1, 4, 3008], checkerOnly: true }
];

export const NAV_ITEMS: NavItem[] = [
  { label: 'Operations', icon: 'home', section: 'operations' },
  { label: 'Reports', icon: 'chart', section: 'reports' },
  { label: 'Approvals', icon: 'check', section: 'approvals', checkerOnly: true }
];

export const ATC_GRADES: AtcGradeOption[] = [
  { label: 'CHANGE TO 42.5R', value: '42.5R,50KG+BAGGED+CEM2+OBA+LINE+1&2' },
  { label: 'CHANGE TO 32.5R', value: 'CEM II-32.5R -(U)-50KG Bagged Cement' },
  { label: 'CHANGE TO 42.5N', value: 'CEM II-42.5N -(U)-50KG Bagged Cement' },
  { label: 'CH TO BAGM', value: 'BAGBM_ZAM_ZM01' },
  { label: 'CH TO 32.5N', value: 'CEM II-32.5N -(U)-50KG Bagged Cement' }
];

export const OPERATION_TITLES: Record<OperationTab, string> = {
  swap: 'Validate Swap',
  manualDriver: 'Add Driver',
  driver: 'Update Driver',
  destination: 'Update Destination',
  online: 'Add Online Trip',
  receiver: 'Update Receiver',
  trip: 'Update Trip',
  grade: 'Change ATC Grade',
  repush: 'Send to Posting-Errors',
  molasses: 'Update Molasses',
  removeTrip: 'Remove Trip ID',
  fetch: 'Fetch ATC Details',
  gate: 'Fetch Gate Details',
  archive: 'Fetch Archive Details',
  tare: 'Fetch Tare Details',
  quantity: 'Fetch Quantity Details',
  gross: 'Fetch Gross Details'
};

export const OPERATION_GUIDANCE: Record<OperationTab, OperationGuidance> = {
  swap: {
    title: 'Before validating an ATC swap',
    summary: 'Use this when a transaction needs to move from one ATC to another under maker-checker approval.',
    notes: [
      'Enter the current ATC in From ATC No. and the replacement ATC in To ATC No.',
      'Pass the trip ID when the swap is tied to a trip transaction.',
      'Tick Swap picking transaction only when the picking transaction should also be swapped.',
      'Add a clear business reason so the checker can approve or decline with context.'
    ]
  },
  manualDriver: {
    title: 'Before adding a driver manually',
    summary: 'Use this when the driver does not already exist in the driver table.',
    notes: [
      'Driver No. must be a positive whole number only.',
      'First name and last name should contain letters and spaces only.',
      'Plant defaults to your current plant but can be reviewed before submission.',
      'Approved requests create the driver with status AV and DDS status ACTIVE.'
    ]
  },
  driver: {
    title: 'Before updating a driver',
    summary: 'Use this when an ATC has the wrong driver details.',
    notes: [
      'Enter the ATC that needs the driver correction.',
      'Pass the new driver value exactly as it should appear after approval.',
      'The change is submitted for checker approval before the transaction is updated.'
    ]
  },
  destination: {
    title: 'Before updating a destination',
    summary: 'Use this when the receiver or destination on an ATC needs correction.',
    notes: [
      'Enter the ATC that requires the destination correction.',
      'Pass the destination value exactly as it should be saved.',
      'The ATC must still be eligible for update; weighed-out transactions may be blocked.',
      'A checker must approve the request before the destination changes.'
    ]
  },
  online: {
    title: 'Before adding an online trip',
    summary: 'Use this when an ATC needs an online trip ID attached.',
    notes: [
      'Enter the ATC number and the online trip ID.',
      'Use the exact trip ID from the source system.',
      'The request remains pending until a checker approves it.'
    ]
  },
  receiver: {
    title: 'Before updating a receiver',
    summary: 'Use this when the receiver/customer name on an ATC needs correction.',
    notes: [
      'Enter the ATC number and the corrected receiver value.',
      'Only submit changes with a verified business reason.',
      'The update follows maker-checker approval before it is applied.'
    ]
  },
  trip: {
    title: 'Before updating a trip',
    summary: 'Use this to validate or update a trip record that is ready for processing.',
    notes: [
      'Enter the trip or ATC identifier in Trip ID.',
      'Confirm the trip is in the expected status before submitting.',
      'The checker approval completes the operational update.'
    ]
  },
  grade: {
    title: 'Before changing ATC grade',
    summary: 'Use this when the grade or item value on an ATC needs correction.',
    notes: [
      'Enter the ATC number that needs the grade change.',
      'Select one of the approved grade buttons; free text is not allowed.',
      'The change is not applied until checker approval is completed.'
    ]
  },
  repush: {
    title: 'Before sending to posting-errors',
    summary: 'Use this when an offline posting error needs to be prepared for repush.',
    notes: [
      'Enter the ATC number with the offline posting issue.',
      'Confirm the transaction is actually in the offline error state.',
      'Approval marks the item for repush.'
    ]
  },
  molasses: {
    title: 'Before updating molasses',
    summary: 'Use this when the item needs to switch between fortified sugar and molasses.',
    notes: [
      'Enter the ATC number to update.',
      'Confirm the current item before submitting.',
      'Checker approval applies the item correction.'
    ]
  },
  removeTrip: {
    title: 'Before removing trip ID',
    summary: 'Use this when a transaction has an invalid CTES trip and delivery combination.',
    notes: [
      'Enter the ATC number with the invalid trip combination.',
      'Approval resets the trip ID for repush handling.',
      'Only use this for confirmed CTES posting errors.'
    ]
  },
  fetch: {
    title: 'Before fetching ATC details',
    summary: 'Use this to inspect ATC details before deciding whether an update is needed.',
    notes: [
      'Enter the ATC number you want to review.',
      'This action is for lookup and validation.',
      'Use the returned details to confirm the next operational action.'
    ]
  },
  gate: {
    title: 'Before fetching gate details',
    summary: 'Use this to review gate-related ATC information.',
    notes: [
      'Enter the ATC number.',
      'Use this when gate access or entry details need verification.',
      'Confirm the plant context before acting on the result.'
    ]
  },
  archive: {
    title: 'Before fetching archive details',
    summary: 'Use this when the active transaction is not enough and archived ATC details are needed.',
    notes: [
      'Enter the ATC number to search in archive data.',
      'Use archive details only for review or correction evidence.',
      'If a change is needed, submit it through the matching operational function.'
    ]
  },
  tare: {
    title: 'Before fetching tare change details',
    summary: 'Use this to review ATC details related to tare change requests.',
    notes: [
      'Enter the ATC number.',
      'Verify the current tare details before taking action.',
      'Checker-only functions remain restricted to approvers.'
    ]
  },
  quantity: {
    title: 'Before fetching quantity update details',
    summary: 'Use this to review ATC details before quantity correction.',
    notes: [
      'Enter the ATC number.',
      'Confirm the current quantity and transaction status.',
      'Use the details to support any follow-up approval request.'
    ]
  },
  gross: {
    title: 'Before fetching gross modification details',
    summary: 'Use this to review ATC details for gross weight modification.',
    notes: [
      'Enter the ATC number.',
      'Confirm the gross weight state before proceeding.',
      'Only authorized checker users can access this function.'
    ]
  }
};
