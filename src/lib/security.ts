import { prisma } from "@/lib/prisma"
import { createClient, getCurrentUserRole } from "@/lib/auth"

// ─────────────────────────────────────────────────────────────────────────────
// SEG-01: Helper de segurança — verifica que o usuário autenticado é dono do contrato.
// Retorna { error: string } se falhar, ou null se OK.
// Todas as Server Actions de aluno que operam sobre um contratoId devem chamar isto.
// ─────────────────────────────────────────────────────────────────────────────
export async function assertAlunoOwnsContract(contratoId: number): Promise<{ error: string } | null> {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: "Não autenticado." }

    const aluno = await prisma.aluno.findUnique({
        where: { profileId: user.id },
        select: { id: true }
    })
    if (!aluno) return { error: "Perfil de aluno não encontrado." }

    const contrato = await prisma.contratoEstagio.findUnique({
        where: { id: contratoId },
        select: { idAluno: true }
    })
    if (!contrato) return { error: "Contrato não encontrado." }
    if (contrato.idAluno !== aluno.id) return { error: "Acesso negado: este contrato não pertence ao seu perfil." }

    return null // OK
}

// ─────────────────────────────────────────────────────────────────────────────
// Verifica que o usuário autenticado é ADMIN ou o PROFESSOR orientador do contrato.
// Retorna { error: string } se falhar, ou null se OK.
// ─────────────────────────────────────────────────────────────────────────────
export async function assertProfessorOrAdminOwnsContract(contratoId: number): Promise<{ error: string; success?: never } | null> {
    const role = await getCurrentUserRole()
    if (role !== "PROFESSOR" && role !== "ADMIN") {
        return { error: "Sem permissão." }
    }

    if (role === "ADMIN") {
        return null
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: "Não autenticado." }

    const professor = await prisma.professor.findUnique({
        where: { profileId: user.id },
        select: { id: true }
    })
    if (!professor) return { error: "Perfil de professor não encontrado." }

    const contrato = await prisma.contratoEstagio.findUnique({
        where: { id: contratoId },
        select: { oferta: { select: { professorOrientadorId: true } } }
    })
    if (!contrato) return { error: "Contrato não encontrado." }
    if (contrato.oferta.professorOrientadorId !== professor.id) {
        return { error: "Acesso negado: este contrato não pertence às suas orientações." }
    }

    return null // OK
}
