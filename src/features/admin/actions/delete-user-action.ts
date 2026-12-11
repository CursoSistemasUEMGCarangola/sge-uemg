'use server'

import { createClient } from '@supabase/supabase-js'
import { prisma } from '@/lib/prisma'
import { getCurrentUserRole } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

const adminClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    }
)

export async function deleteUserAction(userId: string) {
    const role = await getCurrentUserRole()
    if (role !== 'ADMIN') {
        return { success: false, error: "Acesso negado." }
    }

    try {
        // 1. Delete DB Records using transaction
        await prisma.$transaction(async (tx) => {
            const aluno = await tx.aluno.findUnique({
                where: { profileId: userId },
                select: { id: true }
            })

            if (aluno) {
                const contratos = await tx.contratoEstagio.findMany({
                    where: { idAluno: aluno.id },
                    select: { id: true, idOferta: true }
                })
                const contratoIds = contratos.map((c) => c.id)
                const ofertaIds = Array.from(new Set(contratos.map((c) => c.idOferta)))

                if (contratoIds.length > 0) {
                    const contratoIdSet = new Set(contratoIds)
                    const relatorios = await tx.relatorioEncerramento.findMany({
                        where: { idOferta: { in: ofertaIds } },
                        select: { id: true, dadosSnapshot: true }
                    })

                    for (const rel of relatorios) {
                        const snapshot = rel.dadosSnapshot as {
                            alunos?: Array<{ idContrato?: number; [key: string]: unknown }>
                            [key: string]: unknown
                        } | null
                        if (snapshot && Array.isArray(snapshot.alunos)) {
                            const filteredAlunos = snapshot.alunos.filter(
                                (a) => !a.idContrato || !contratoIdSet.has(a.idContrato)
                            )
                            if (filteredAlunos.length !== snapshot.alunos.length) {
                                await tx.relatorioEncerramento.update({
                                    where: { id: rel.id },
                                    data: {
                                        dadosSnapshot: {
                                            ...snapshot,
                                            alunos: filteredAlunos
                                        } as any
                                    }
                                })
                            }
                        }
                    }

                    await tx.diarioAtividade.deleteMany({ where: { idContrato: { in: contratoIds } } })
                    await tx.acompanhamentoEtapa.deleteMany({ where: { idContrato: { in: contratoIds } } })
                    await tx.contratoEstagio.deleteMany({ where: { idAluno: aluno.id } })
                }

                await tx.aluno.delete({ where: { id: aluno.id } })
            }

            await tx.professor.deleteMany({ where: { profileId: userId } })

            // Delete Profile
            await tx.profile.delete({ where: { id: userId } })
        })

        // 2. Delete Auth User
        const { error: authError } = await adminClient.auth.admin.deleteUser(userId)

        if (authError) {
            console.error("Auth Delete Error:", authError)
            return { success: false, error: "Dados apagados do sistema, mas houve erro ao remover o acesso de login." }
        }

        revalidatePath('/admin')
        revalidatePath('/admin/alunos')
        revalidatePath('/admin/professores')
        return { success: true }

    } catch (error) {
        console.error("Delete User Error:", error)
        const prismaCode = (error as { code?: string })?.code
        if (prismaCode === 'P2003' || String(error).includes("Foreign key constraint")) {
            return { success: false, error: "Não é possível excluir este usuário pois ele possui registros vinculados (Ofertas de Orientação, etc)." }
        }
        return {
            success: false,
            error: "Erro interno ao excluir usuário."
        }
    }
}
