'use client'

import { deleteUserAction } from "@/features/admin/actions/delete-user-action"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Trash2, Loader2, AlertTriangle } from "lucide-react"
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useState, useTransition } from "react"
import { useToast } from "@/hooks/use-toast"

interface DeleteUserButtonProps {
    userId: string
    userName: string
    contractsCount?: number
    concludedContractsCount?: number
}

export function DeleteUserButton({
    userId,
    userName,
    contractsCount = 0,
    concludedContractsCount = 0,
}: DeleteUserButtonProps) {
    const [open, setOpen] = useState(false)
    const [step, setStep] = useState<1 | 2>(1)
    const [confirmText, setConfirmText] = useState("")
    const [isPending, startTransition] = useTransition()
    const { toast } = useToast()

    const hasContracts = contractsCount > 0
    const activeOrPendingCount = Math.max(0, contractsCount - concludedContractsCount)

    const handleOpenChange = (nextOpen: boolean) => {
        setOpen(nextOpen)
        if (!nextOpen) {
            setStep(1)
            setConfirmText("")
        }
    }

    const handleDelete = () => {
        startTransition(async () => {
            const result = await deleteUserAction(userId)
            if (result.success) {
                toast({
                    title: "Usuário excluído",
                    description: `O usuário ${userName} foi removido com sucesso.`,
                })
                handleOpenChange(false)
            } else {
                toast({
                    variant: "destructive",
                    title: "Erro ao excluir",
                    description: result.error,
                })
                handleOpenChange(false)
            }
        })
    }

    return (
        <AlertDialog open={open} onOpenChange={handleOpenChange}>
            <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-700 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                {step === 1 && (
                    <>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="flex items-center gap-2">
                                {hasContracts && <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />}
                                Excluir Usuário?
                            </AlertDialogTitle>
                            <AlertDialogDescription asChild>
                                <div className="space-y-3 text-sm text-muted-foreground">
                                    <p>
                                        Tem certeza que deseja excluir <b className="text-foreground">{userName}</b>?
                                    </p>

                                    {hasContracts ? (
                                        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-red-900 space-y-2">
                                            <p className="font-semibold">
                                                Atenção: este aluno possui {contractsCount} contrato(s) de estágio registrado(s)
                                                {concludedContractsCount > 0 && activeOrPendingCount > 0
                                                    ? ` (${concludedContractsCount} concluído(s)/encerrado(s) e ${activeOrPendingCount} em andamento/pendente(s))`
                                                    : concludedContractsCount > 0
                                                    ? ` (${concludedContractsCount} concluído(s)/encerrado(s))`
                                                    : ` (${activeOrPendingCount} em andamento/pendente(s))`}.
                                            </p>
                                            <p className="text-xs font-medium">Consequências irreversíveis da exclusão:</p>
                                            <ul className="list-disc pl-5 text-xs space-y-1">
                                                <li>Todos os contratos de estágio vinculados a este aluno serão apagados permanentemente.</li>
                                                <li>Todo o histórico de etapas, pareceres dos orientadores e diários de atividades será perdido.</li>
                                                <li>Relatórios e documentos vinculados ao aluno deixarão de existir no sistema.</li>
                                                <li>O perfil e o acesso de login do aluno serão removidos definitivamente.</li>
                                            </ul>
                                        </div>
                                    ) : (
                                        <p>
                                            Esta ação não pode ser desfeita e removerá todo o histórico e acesso deste usuário.
                                        </p>
                                    )}
                                </div>
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={isPending}>Cancelar</AlertDialogCancel>
                            {hasContracts ? (
                                <Button
                                    type="button"
                                    variant="destructive"
                                    onClick={() => setStep(2)}
                                >
                                    Continuar para confirmação
                                </Button>
                            ) : (
                                <AlertDialogAction
                                    onClick={(e) => {
                                        e.preventDefault()
                                        handleDelete()
                                    }}
                                    disabled={isPending}
                                    className="bg-red-600 hover:bg-red-700"
                                >
                                    {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Sim, Excluir
                                </AlertDialogAction>
                            )}
                        </AlertDialogFooter>
                    </>
                )}

                {step === 2 && (
                    <>
                        <AlertDialogHeader>
                            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
                                <AlertTriangle className="h-5 w-5 shrink-0" />
                                Confirmação Final de Exclusão
                            </AlertDialogTitle>
                            <AlertDialogDescription asChild>
                                <div className="space-y-3 text-sm text-muted-foreground">
                                    <p>
                                        Você está prestes a excluir permanentemente <b className="text-foreground">{userName}</b> e todos os seus{" "}
                                        <b className="text-foreground">{contractsCount} contrato(s) de estágio</b>, diários de atividades e histórico de etapas.
                                    </p>
                                    <div className="space-y-2 pt-1">
                                        <Label htmlFor={`confirm-delete-${userId}`} className="text-foreground font-medium">
                                            Para confirmar, digite <span className="font-mono font-bold text-red-600">EXCLUIR</span> abaixo:
                                        </Label>
                                        <Input
                                            id={`confirm-delete-${userId}`}
                                            value={confirmText}
                                            onChange={(e) => setConfirmText(e.target.value)}
                                            placeholder="Digite EXCLUIR"
                                            disabled={isPending}
                                            autoComplete="off"
                                        />
                                    </div>
                                </div>
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setStep(1)
                                    setConfirmText("")
                                }}
                                disabled={isPending}
                            >
                                Voltar
                            </Button>
                            <AlertDialogAction
                                onClick={(e) => {
                                    e.preventDefault()
                                    handleDelete()
                                }}
                                disabled={isPending || confirmText.trim().toUpperCase() !== "EXCLUIR"}
                                className="bg-red-600 hover:bg-red-700"
                            >
                                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Excluir Definitivamente
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </>
                )}
            </AlertDialogContent>
        </AlertDialog>
    )
}
