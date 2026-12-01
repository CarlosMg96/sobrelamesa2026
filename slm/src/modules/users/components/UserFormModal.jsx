import React, { useEffect, useState } from 'react';
import { showToast } from '../../../shared/utils/alerts';
import {
    createUserService,
    updateUserService,
    USER_ROLE_OPTIONS,
} from '../services/users.service';

export default function UserFormModal({ user, areas, onClose, onSaved }) {
    const isEdit = Boolean(user);

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [pwds, setPwds] = useState('');
    const [tipoUsuario, setTipoUsuario] = useState(3);
    const [area, setArea] = useState('0');
    const [showPassword, setShowPassword] = useState(false);
    const [showAuthPassword, setShowAuthPassword] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (user) {
            setName(user.name || '');
            setEmail(user.email || '');
            setPassword('');
            setPwds('');
            setTipoUsuario(user.tipo_usuario || 3);
            setArea(user.area ? String(user.area) : '0');
        } else {
            setName('');
            setEmail('');
            setPassword('');
            setPwds('');
            setTipoUsuario(3);
            setArea('0');
        }
        setShowPassword(false);
        setShowAuthPassword(false);
    }, [user]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !saving) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose, saving]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const trimmedName = name.trim();
        const trimmedEmail = email.trim();
        const trimmedPassword = password.trim();
        const trimmedPwds = pwds.trim();

        if (!trimmedName) {
            showToast('El nombre es obligatorio', 'warning');
            return;
        }
        if (!trimmedEmail) {
            showToast('El correo electrónico es obligatorio', 'warning');
            return;
        }
        if (!isEdit && trimmedPassword.length < 4) {
            showToast('La contraseña es obligatoria (mínimo 4 caracteres)', 'warning');
            return;
        }
        if (isEdit && trimmedPassword.length > 0 && trimmedPassword.length < 4) {
            showToast('La nueva contraseña debe tener al menos 4 caracteres', 'warning');
            return;
        }

        const payload = {
            name: trimmedName,
            email: trimmedEmail,
            tipo_usuario: Number(tipoUsuario),
            area: area === '0' ? null : Number(area),
        };

        if (!isEdit || trimmedPassword.length > 0) {
            payload.password = trimmedPassword;
        }
        if (trimmedPwds.length > 0) {
            payload.pwds = trimmedPwds;
        }

        setSaving(true);
        try {
            if (isEdit) {
                await updateUserService(user.id, payload);
                showToast('Personal actualizado con éxito', 'success');
            } else {
                await createUserService(payload);
                showToast('Personal registrado con éxito', 'success');
            }
            onSaved();
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                (isEdit ? 'Error al actualizar el personal' : 'Error al registrar el personal');
            showToast(msg, 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div
            className="usr-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
                if (e.target === e.currentTarget && !saving) onClose();
            }}
        >
            <div className="usr-modal-dialog">
                <div className="usr-modal-header">
                    <h5 className="usr-modal-title">
                        <i className={`bi ${isEdit ? 'bi-pencil-square' : 'bi-person-plus'} text-primary`}></i>
                        <span>{isEdit ? 'Editar Personal' : 'Nuevo Personal'}</span>
                    </h5>
                    <button
                        type="button"
                        className="usr-modal-close"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Cerrar"
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="usr-modal-body">
                        <div className="row g-3">
                            <div className="col-md-6">
                                <label htmlFor="usr-name" className="usr-form-label">
                                    Nombre <span className="text-danger">*</span>
                                </label>
                                <input
                                    id="usr-name"
                                    type="text"
                                    className="usr-form-control"
                                    placeholder="Nombre completo"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    required
                                    autoFocus
                                />
                            </div>

                            <div className="col-md-6">
                                <label htmlFor="usr-email" className="usr-form-label">
                                    Correo Electrónico <span className="text-danger">*</span>
                                </label>
                                <input
                                    id="usr-email"
                                    type="email"
                                    className="usr-form-control"
                                    placeholder="usuario@sobrelamesa.mx"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="col-md-6">
                                <label htmlFor="usr-password" className="usr-form-label">
                                    Contraseña {!isEdit && <span className="text-danger">*</span>}
                                </label>
                                <div className="usr-pwd-wrap">
                                    <input
                                        id="usr-password"
                                        type={showPassword ? 'text' : 'password'}
                                        className="usr-form-control"
                                        placeholder={
                                            isEdit
                                                ? 'Dejar vacío para mantener la actual'
                                                : 'Mínimo 4 caracteres'
                                        }
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required={!isEdit}
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        className="usr-pwd-toggle"
                                        onClick={() => setShowPassword((v) => !v)}
                                        tabIndex={-1}
                                        title={showPassword ? 'Ocultar' : 'Mostrar'}
                                    >
                                        <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                                    </button>
                                </div>
                                {isEdit && (
                                    <span className="usr-form-hint">
                                        Solo ingrésala si deseas cambiar la contraseña de acceso.
                                    </span>
                                )}
                            </div>

                            <div className="col-md-6">
                                <label htmlFor="usr-role" className="usr-form-label">
                                    Rol / Tipo de Usuario <span className="text-danger">*</span>
                                </label>
                                <select
                                    id="usr-role"
                                    className="usr-form-select"
                                    value={tipoUsuario}
                                    onChange={(e) => setTipoUsuario(Number(e.target.value))}
                                    required
                                >
                                    {USER_ROLE_OPTIONS.map((role) => (
                                        <option key={role.value} value={role.value}>
                                            {role.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="col-md-6">
                                <label htmlFor="usr-pwds" className="usr-form-label">
                                    Contraseña de Autorización
                                </label>
                                <div className="usr-pwd-wrap">
                                    <input
                                        id="usr-pwds"
                                        type={showAuthPassword ? 'text' : 'password'}
                                        className="usr-form-control"
                                        placeholder={
                                            isEdit && user?.hasAuthPassword
                                                ? 'Configurada (dejar vacío para conservar)'
                                                : 'Clave para autorizaciones internas'
                                        }
                                        value={pwds}
                                        onChange={(e) => setPwds(e.target.value)}
                                        autoComplete="new-password"
                                    />
                                    <button
                                        type="button"
                                        className="usr-pwd-toggle"
                                        onClick={() => setShowAuthPassword((v) => !v)}
                                        tabIndex={-1}
                                        title={showAuthPassword ? 'Ocultar' : 'Mostrar'}
                                    >
                                        <i className={`bi ${showAuthPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                                    </button>
                                </div>
                            </div>

                            <div className="col-md-6">
                                <label htmlFor="usr-area" className="usr-form-label">
                                    Área de Trabajo
                                </label>
                                <select
                                    id="usr-area"
                                    className="usr-form-select"
                                    value={area}
                                    onChange={(e) => setArea(e.target.value)}
                                >
                                    <option value="0">Sin área especificada</option>
                                    {areas.map((a) => (
                                        <option key={a.id} value={String(a.id)}>
                                            {a.categoria}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="usr-modal-footer">
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm rounded-pill px-4"
                            onClick={onClose}
                            disabled={saving}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary btn-sm rounded-pill px-4"
                            disabled={saving}
                        >
                            {saving ? (
                                <>
                                    <span className="spinner-border spinner-border-sm me-2"></span>
                                    Guardando…
                                </>
                            ) : isEdit ? (
                                'Guardar Cambios'
                            ) : (
                                'Registrar'
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
