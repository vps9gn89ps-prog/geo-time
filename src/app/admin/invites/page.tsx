"use client"

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n/client'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Badge } from '@/components/ui/Badge'
import { Copy, Plus, Trash2 } from 'lucide-react'

export default function InvitesPage() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [invites, setInvites] = useState<any[]>([])
  const [businessId, setBusinessId] = useState<string | null>(null)
  const supabase = createClient()

  const fetchInvites = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: profile } = await supabase
        .from('profiles')
        .select('business_id')
        .eq('id', user.id)
        .single()
      
      if (!profile?.business_id) return
      setBusinessId(profile.business_id)

      const { data } = await supabase
        .from('invite_codes')
        .select('*')
        .eq('business_id', profile.business_id)
        .order('created_at', { ascending: false })

      setInvites(data || [])
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInvites()
  }, [])

  const handleGenerate = async () => {
    if (!businessId) return
    const newCode = 'GEO-' + Math.random().toString(36).substring(2, 8).toUpperCase()
    const expires = new Date()
    expires.setDate(expires.getDate() + 30)

    try {
      await supabase
        .from('invite_codes')
        .insert({
          business_id: businessId,
          code: newCode,
          expires_at: expires.toISOString(),
          used: false
        })
      fetchInvites()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await supabase.from('invite_codes').delete().eq('id', id)
      setInvites(prev => prev.filter(inv => inv.id !== id))
    } catch (err) {
      console.error(err)
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  if (loading) return <div className="text-white animate-pulse">{t('common.loading')}</div>

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">{t('admin.invites.title')}</h1>
          <p className="text-[var(--text-secondary)]">{t('admin.invites.subtitle')}</p>
        </div>
        <Button onClick={handleGenerate} className="shrink-0">
          <Plus size={18} /> {t('admin.invites.generate')}
        </Button>
      </div>

      <Card variant="glass">
        <CardContent className="p-0">
          {invites.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.invites.table.code')}</TableHead>
                  <TableHead>{t('admin.invites.table.created')}</TableHead>
                  <TableHead>{t('admin.invites.table.expires')}</TableHead>
                  <TableHead>{t('admin.invites.table.status')}</TableHead>
                  <TableHead>{t('admin.invites.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invites.map((invite) => {
                  const isExpired = new Date(invite.expires_at) < new Date()
                  return (
                    <TableRow key={invite.id}>
                      <TableCell className="font-mono text-lg font-bold text-indigo-400">
                        {invite.code}
                      </TableCell>
                      <TableCell>{new Date(invite.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className={isExpired && !invite.used ? "text-[var(--danger)]" : ""}>
                        {new Date(invite.expires_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        {invite.used ? (
                          <Badge variant="default">{t('admin.invites.used')}</Badge>
                        ) : isExpired ? (
                          <Badge variant="danger">Expired</Badge>
                        ) : (
                          <Badge variant="success">{t('admin.invites.available')}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => copyToClipboard(invite.code)}
                            title={t('admin.invites.copy')}
                          >
                            <Copy size={16} />
                          </Button>
                          {!invite.used && (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-[var(--danger)] hover:text-white hover:bg-[var(--danger)]"
                              onClick={() => handleDelete(invite.id)}
                              title={t('common.delete')}
                            >
                              <Trash2 size={16} />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-[var(--text-secondary)]">
              {t('admin.invites.noCodes')}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
