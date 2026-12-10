import type { components } from "@/types/api";

export type Equipment = components["schemas"]["EquipmentResponseDto"];
export type EquipmentListResponse =
  components["schemas"]["EquipmentListResponseDto"];
export type CreateEquipmentDto = components["schemas"]["CreateEquipmentDto"];
export type UpdateEquipmentDto = components["schemas"]["UpdateEquipmentDto"];
export type EquipmentMaintenanceTask =
  components["schemas"]["EquipmentMaintenanceTaskResponseDto"];
export type CreateEquipmentMaintenanceTaskDto =
  components["schemas"]["CreateEquipmentMaintenanceTaskDto"];
export type UpdateEquipmentMaintenanceTaskDto =
  components["schemas"]["UpdateEquipmentMaintenanceTaskDto"];
export type EquipmentMaintenanceDue =
  components["schemas"]["EquipmentMaintenanceDueResponseDto"];
