import {
  attendanceEmployeeFilterFieldValues,
  attendanceEmployeeSortFieldValues,
  attendanceEmployeeLeaveFilterFieldValues,
  attendanceEmployeeLeaveSortFieldValues,
  attendanceHolidaySubstituteFilterFieldValues,
  attendanceHolidaySubstituteSortFieldValues,
  attendanceAnnualLeaveNoticeFilterFieldValues,
  attendanceAnnualLeaveNoticeSortFieldValues,
  attendanceLeaveBalanceFilterFieldValues,
  attendanceLeaveBalanceSortFieldValues,
  attendanceLeaveCaseFilterFieldValues,
  attendanceLeaveCaseSortFieldValues,
  attendanceLeaveTypeFilterFieldValues,
  attendanceLeaveTypeSortFieldValues,
  attendanceParentalChildFilterFieldValues,
  attendanceParentalChildSortFieldValues,
  attendanceParentalReturnFilterFieldValues,
  attendanceParentalReturnSortFieldValues,
  attendanceRequestFilterFieldValues,
  attendanceRequestSortFieldValues,
  attendanceShiftFilterFieldValues,
  attendanceShiftSortFieldValues,
  attendanceShiftTypeFilterFieldValues,
  attendanceShiftTypeSortFieldValues,
  type components,
  payrollBlockerValues,
  payrollEarningTypeFilterFieldValues,
  payrollEarningTypeSortFieldValues,
  payrollStatementFilterFieldValues,
  payrollStatementSortFieldValues,
  payrollViolationValues,
} from "@/types/api";

export type AttendanceEmployee =
  components["schemas"]["AttendanceEmployeeResponseDto"];
export type AttendanceEmployeeSummary =
  components["schemas"]["AttendanceEmployeeSummaryResponseDto"];
export type AttendanceEmployeeStatus =
  components["schemas"]["AttendanceEmployeeStatus"];
export type AttendanceEmploymentType =
  components["schemas"]["AttendanceEmploymentType"];
export type AttendanceWorkPermitStatus =
  components["schemas"]["AttendanceWorkPermitStatus"];
export type FoodHygieneStatus = components["schemas"]["FoodHygieneStatus"];
export type AttendanceHealthCheck =
  components["schemas"]["AttendanceHealthCheckResponseDto"];
export type AttendanceHygieneTrainings =
  components["schemas"]["AttendanceHygieneTrainingsResponseDto"];
export type AttendanceLegalStatus =
  components["schemas"]["AttendanceLegalStatus"];
export type AttendanceLegalStatusObligation =
  components["schemas"]["AttendanceLegalStatusObligationResponseDto"];
export type SaveAttendanceEmployee =
  components["schemas"]["SaveAttendanceEmployeeDto"];
export type AttendanceAvailability =
  components["schemas"]["AttendanceAvailabilityResponseDto"];
export type AttendanceEmployeeAvailability =
  components["schemas"]["AttendanceEmployeeAvailabilityResponseDto"];
export type SaveAttendanceAvailabilityDto =
  components["schemas"]["SaveAttendanceAvailabilityDto"];
export type AttendanceContext =
  components["schemas"]["AttendanceContextResponseDto"];
export type AttendanceReviewCounts =
  components["schemas"]["AttendanceReviewCountsResponseDto"];
export type AttendanceBatchResult =
  components["schemas"]["AttendanceBatchResponseDto"];
export type AttendanceShift =
  components["schemas"]["AttendanceShiftResponseDto"];
export type AttendanceShiftDraft =
  components["schemas"]["AttendanceShiftDraftResponseDto"];
export type AttendanceSwapCandidate =
  components["schemas"]["SwapCandidateResponseDto"];
export type AttendanceClaimableShift =
  components["schemas"]["ClaimableShiftResponseDto"];
export type AttendanceOpenShift = components["schemas"]["OpenShiftResponseDto"];
export type AttendanceOtherStoreShift =
  components["schemas"]["AttendanceOtherStoreShiftResponseDto"];
export type AttendanceStoreTravel =
  components["schemas"]["AttendanceStoreTravelResponseDto"];
export type AttendanceShiftType =
  components["schemas"]["AttendanceShiftTypeResponseDto"];
export type SaveAttendanceShiftTypeDto =
  components["schemas"]["SaveAttendanceShiftTypeDto"];
export type UpdateAttendanceShiftTypeDto =
  components["schemas"]["UpdateAttendanceShiftTypeDto"];
export type AttendanceShiftTypePage =
  components["schemas"]["AttendanceShiftTypesResponseDto"];
export type AttendanceTeam = components["schemas"]["AttendanceTeamResponseDto"];
export type StaffingDataSource = components["schemas"]["StaffingDataSource"];
export type RemindAttendanceAvailability =
  components["schemas"]["RemindAttendanceAvailabilityDto"];
export type AttendanceStaffingHour =
  components["schemas"]["AttendanceStaffingHourResponseDto"];
export type AttendanceStaffingDay =
  components["schemas"]["AttendanceStaffingDayResponseDto"];
export type AttendanceStaffingForecast =
  components["schemas"]["AttendanceStaffingForecastResponseDto"];
export type AttendanceCalendarDayKinds =
  components["schemas"]["AttendanceCalendarDayKindsResponseDto"];
export type AttendanceShiftPage =
  components["schemas"]["AttendanceShiftsResponseDto"];
export type AttendanceEvent =
  components["schemas"]["AttendanceEventResponseDto"];
export type AttendanceEventAction =
  components["schemas"]["AttendanceEventAction"];
export type AttendanceRequest =
  components["schemas"]["AttendanceRequestResponseDto"];
export type AttendanceRequestPage =
  components["schemas"]["AttendanceRequestsResponseDto"];
export type AttendanceLeaveEstimate =
  components["schemas"]["AttendanceLeaveEstimateResponseDto"];
export type AttendanceLeaveType =
  components["schemas"]["AttendanceLeaveTypeResponseDto"];
export type SaveAttendanceLeaveTypeDto =
  components["schemas"]["SaveAttendanceLeaveTypeDto"];
export type UpdateAttendanceLeaveTypeDto =
  components["schemas"]["UpdateAttendanceLeaveTypeDto"];
export type AttendanceLeaveTypePage =
  components["schemas"]["AttendanceLeaveTypesResponseDto"];
export type AttendanceEmployeeLeave =
  components["schemas"]["AttendanceEmployeeLeaveResponseDto"];
export type AttendanceEmployeeLeavePage =
  components["schemas"]["AttendanceEmployeeLeavesResponseDto"];
export type AttendanceLeaveBalancePage =
  components["schemas"]["AttendanceLeaveBalancesResponseDto"];
export type AttendanceLeaveCasePage =
  components["schemas"]["AttendanceLeaveCasesResponseDto"];
export type AttendanceParentalChild =
  components["schemas"]["AttendanceParentalChildResponseDto"];
export type AttendanceParentalChildPage =
  components["schemas"]["AttendanceParentalChildrenResponseDto"];
export type AttendanceAnnualLeaveNotice =
  components["schemas"]["AttendanceAnnualLeaveNoticeResponseDto"];
export type AttendanceAnnualLeaveNoticePage =
  components["schemas"]["AttendanceAnnualLeaveNoticesResponseDto"];
export type AttendanceParentalReturn =
  components["schemas"]["AttendanceParentalReturnResponseDto"];
export type AttendanceParentalReturnPage =
  components["schemas"]["AttendanceParentalReturnsResponseDto"];
export type AttendanceLeaveBalance =
  components["schemas"]["AttendanceLeaveBalanceResponseDto"];
export type AttendanceHolidaySubstitute =
  components["schemas"]["AttendanceHolidaySubstituteResponseDto"];
export type AttendanceHolidaySubstitutePage =
  components["schemas"]["AttendanceHolidaySubstitutesResponseDto"];
export type AttendanceHolidaySubstituteCandidates =
  components["schemas"]["AttendanceHolidaySubstituteCandidatesResponseDto"];
export type EmployerHealthSupplement =
  components["schemas"]["EmployerHealthSupplementResponseDto"];
export type AttendanceLeaveCase =
  components["schemas"]["AttendanceLeaveCaseResponseDto"];
export type AttendanceMember =
  components["schemas"]["AttendanceMemberResponseDto"];

export type AttendanceMemberPage =
  components["schemas"]["AttendanceMembersResponseDto"];
export type AttendanceSettings =
  components["schemas"]["AttendanceSettingsResponseDto"];
export type OccupationalIndustryRate =
  components["schemas"]["OccupationalIndustryRateResponseDto"];
export type AttendanceGeneratedDrafts =
  components["schemas"]["GenerateAttendanceShiftDraftsResponseDto"];
export type AttendanceCopyWeekResult =
  components["schemas"]["AttendanceCopyWeekResponseDto"];
export type PayrollStatement =
  components["schemas"]["PayrollStatementResponseDto"];
export type PayrollStatementListItem =
  components["schemas"]["PayrollStatementListItemResponseDto"];
export type PayrollStatementPage =
  components["schemas"]["PayrollStatementsResponseDto"];
export type PayrollTerms = components["schemas"]["PayrollTermsResponseDto"];
export type PayrollEarningType =
  components["schemas"]["PayrollEarningTypeResponseDto"];
export type PayrollRuleIngestResult =
  components["schemas"]["PayrollRuleIngestResponseDto"];
export type PayrollRuleSet = components["schemas"]["PayrollRuleSetResponseDto"];
export type PayrollEarningTypePage =
  components["schemas"]["PayrollEarningTypesResponseDto"];
export type PayrollEarningInput =
  components["schemas"]["PayrollEarningInputDto"];
export type PayrollWithholdingSummary =
  components["schemas"]["PayrollWithholdingSummaryResponseDto"];
export type PayrollNonResidentPayment =
  components["schemas"]["PayrollNonResidentPaymentResponseDto"];
export type PayrollWithholdingCertificate =
  components["schemas"]["PayrollWithholdingCertificateResponseDto"];
export type PayrollWithholdingUnit =
  components["schemas"]["PayrollWithholdingUnitDto"];
export type PayrollWithholdingFile =
  components["schemas"]["PayrollWithholdingFileResponseDto"];
export type MyWithholdingCertificate =
  components["schemas"]["MyWithholdingCertificateResponseDto"];
export type AttendanceShiftTypeFilterField =
  (typeof attendanceShiftTypeFilterFieldValues)[number];
export type AttendanceShiftTypeSortField =
  (typeof attendanceShiftTypeSortFieldValues)[number];
export type PayrollEarningTypeFilterField =
  (typeof payrollEarningTypeFilterFieldValues)[number];
export type PayrollEarningTypeSortField =
  (typeof payrollEarningTypeSortFieldValues)[number];

export type PayrollBlocker = (typeof payrollBlockerValues)[number];
export type PayrollViolation = (typeof payrollViolationValues)[number];

export type AttendanceRequestFilterField =
  (typeof attendanceRequestFilterFieldValues)[number];
export type AttendanceShiftFilterField =
  (typeof attendanceShiftFilterFieldValues)[number];
export type AttendanceEmployeeFilterField =
  (typeof attendanceEmployeeFilterFieldValues)[number];
export type AttendanceLeaveTypeFilterField =
  (typeof attendanceLeaveTypeFilterFieldValues)[number];
export type AttendanceEmployeeLeaveFilterField =
  (typeof attendanceEmployeeLeaveFilterFieldValues)[number];
export type AttendanceLeaveBalanceFilterField =
  (typeof attendanceLeaveBalanceFilterFieldValues)[number];
export type AttendanceAnnualLeaveNoticeFilterField =
  (typeof attendanceAnnualLeaveNoticeFilterFieldValues)[number];
export type AttendanceHolidaySubstituteFilterField =
  (typeof attendanceHolidaySubstituteFilterFieldValues)[number];
export type AttendanceHolidaySubstituteSortField =
  (typeof attendanceHolidaySubstituteSortFieldValues)[number];
export type AttendanceLeaveCaseFilterField =
  (typeof attendanceLeaveCaseFilterFieldValues)[number];
export type AttendanceParentalChildFilterField =
  (typeof attendanceParentalChildFilterFieldValues)[number];
export type AttendanceParentalReturnFilterField =
  (typeof attendanceParentalReturnFilterFieldValues)[number];

export type AttendanceRequestSortField =
  (typeof attendanceRequestSortFieldValues)[number];
export type AttendanceShiftSortField =
  (typeof attendanceShiftSortFieldValues)[number];
export type AttendanceEmployeeSortField =
  (typeof attendanceEmployeeSortFieldValues)[number];
export type AttendanceLeaveTypeSortField =
  (typeof attendanceLeaveTypeSortFieldValues)[number];
export type AttendanceEmployeeLeaveSortField =
  (typeof attendanceEmployeeLeaveSortFieldValues)[number];
export type AttendanceLeaveBalanceSortField =
  (typeof attendanceLeaveBalanceSortFieldValues)[number];
export type AttendanceAnnualLeaveNoticeSortField =
  (typeof attendanceAnnualLeaveNoticeSortFieldValues)[number];
export type AttendanceLeaveCaseSortField =
  (typeof attendanceLeaveCaseSortFieldValues)[number];
export type AttendanceParentalChildSortField =
  (typeof attendanceParentalChildSortFieldValues)[number];
export type AttendanceParentalReturnSortField =
  (typeof attendanceParentalReturnSortFieldValues)[number];
export type PayrollStatementFilterField =
  (typeof payrollStatementFilterFieldValues)[number];
export type PayrollStatementSortField =
  (typeof payrollStatementSortFieldValues)[number];

export type SetMealSignature = components["schemas"]["SetMealSignatureDto"];
export type StaffBenefits = components["schemas"]["StaffBenefitsResponseDto"];
