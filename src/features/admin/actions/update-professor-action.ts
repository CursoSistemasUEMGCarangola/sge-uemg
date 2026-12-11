'use server'

import { createClient } from '@supabase/supabase-js'
import { adminProfessorUpdateSchema } from '../schemas/admin-professor-update-schema'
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

export async function updateProfessorAction(prevState: any, formData: FormData) {
    const role = await getCurrentUserRole()
    if (role !== 'ADMIN') {
        return { success: false, error: "Acesso negado." }
    }

    const rawData = Object.fromEntries(formData.entries())
    const validatedFields = adminProfessorUpdateSchema.safeParse(rawData)

    if (!validatedFields.success) {
        return {
            success: false,
            error: "Dados inválidos.",
            fieldErrors: validatedFields.error.flatten().fieldErrors
        }
    }

    const { id, email, password, fullName, masp, telefone, cursoId, emailAlternativo } = validatedFields.data

    try {
        await prisma.$transaction(async (tx) => {
            await tx.profile.update({
                where: { id },
                data: {
                    nomeCompleto: fullName,
                    email,
                    emailAlternativo: emailAlternativo,
                    telefone
                }
            })

            await tx.professor.update({
                where: { profileId: id },
                data: {
                    masp,
                    cursoId
                }
            })
        })

        const updateData: any = {
            email,
            user_metadata: { full_name: fullName }
        }
        if (password && password.length >= 6) {
            updateData.password = password
        }

        const { error: authError } = await adminClient.auth.admin.updateUserById(
            id,
            updateData
        )

        if (authError) {
            console.error("Auth Update Error:", authError)
            revalidatePath('/admin/professores')
            revalidatePath('/admin')
            return { success: true, warning: "Dados salvos, mas houve erro ao atualizar login: " + authError.message }
        }

        revalidatePath('/admin/professores')
        revalidatePath('/admin')
        return { success: true }

    } catch (error) {
        console.error("Update Professor Error:", error)
        return {
            success: false,
            error: "Erro interno ao atualizar professor."
        }
    }
}
