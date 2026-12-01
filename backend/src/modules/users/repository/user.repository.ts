import {
    AreaOption,
    CreateUserPersistence,
    PermissionRow,
    UpdateUserPersistence,
    UserListQuery,
    UserRow,
    UserSummaryDTO,
} from "../interfaces/user.interface";

export interface UserRepository {
    findAll(query: UserListQuery): Promise<{ rows: UserRow[]; total: number }>;
    getSummary(): Promise<UserSummaryDTO>;
    findById(id: number): Promise<UserRow | null>;
    findByEmail(email: string): Promise<{ id: number; email: string; status: number } | null>;
    getAreas(): Promise<AreaOption[]>;
    create(data: CreateUserPersistence): Promise<number>;
    update(id: number, data: UpdateUserPersistence): Promise<void>;
    updateStatus(id: number, status: 0 | 1): Promise<void>;
    hardDeleteInactiveUser(id: number): Promise<void>;
    getAllPermissions(): Promise<PermissionRow[]>;
    getUserPermissionIds(userId: number): Promise<number[]>;
    addUserPermissions(userId: number, permissionIds: number[]): Promise<void>;
    removeUserPermissions(userId: number, permissionIds: number[]): Promise<void>;
    syncUserPermissions(userId: number, permissionIds: number[]): Promise<void>;
}
