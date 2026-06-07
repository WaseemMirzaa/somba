import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Address, AddressReq, PublicUser, SetLanguageReq, UpdateMeReq } from '@somba/contracts';
import { apiFetch } from '../client';

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<PublicUser>('/me'),
  });
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateMeReq) => apiFetch<PublicUser>('/me', { method: 'PUT', body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['me'] }),
  });
}

export function useSetLanguage() {
  return useMutation({
    mutationFn: (body: SetLanguageReq) =>
      apiFetch<{ language: string }>('/me/language', { method: 'PUT', body }),
  });
}

export function useAddresses() {
  return useQuery({
    queryKey: ['addresses'],
    queryFn: () => apiFetch<Address[]>('/me/addresses'),
  });
}

export function useCreateAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AddressReq) =>
      apiFetch<Address>('/me/addresses', { method: 'POST', body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['addresses'] }),
  });
}

export function useUpdateAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: AddressReq }) =>
      apiFetch<Address>(`/me/addresses/${id}`, { method: 'PUT', body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['addresses'] }),
  });
}

export function useDeleteAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/me/addresses/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['addresses'] }),
  });
}
