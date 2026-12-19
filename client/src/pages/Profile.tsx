import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import {
  fetchAcademicProfile,
  saveAcademicProfile,
} from '../services/profileDocumentService';
import {
  createEmptyAcademicProfile,
  evaluateLanguageEquivalenceGuard,
  type AcademicProfileData,
  type EducationEntry,
  type LanguageEvidenceEntry,
  type PublicationEntry,
  type RefereeEntry,
} from '../utils/profileDocumentUtils';
import type { EvidenceTier } from '../types/v2.types';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { LoadingState } from '../components/ui/StateFeedback';

const EVIDENCE_TIERS: EvidenceTier[] = [
  'User-provided statement',
  'Uploaded supporting document',
  'Verified extracted document evidence',
];

export function Profile() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const [profile, setProfile] = useState<AcademicProfileData>(() =>
    createEmptyAcademicProfile(user?.name)
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const remote = await fetchAcademicProfile(accessToken);
      if (remote) setProfile(remote);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: AcademicProfileData = {
      ...profile,
      confirmedForReuse: true,
      updatedAt: new Date().toISOString(),
    };
    setProfile(updated);

    if (!accessToken) return;
    setSaving(true);
    try {
      const saved = await saveAcademicProfile(accessToken, updated);
      if (saved) {
        setProfile(saved);
        toast.success('Academic profile saved & confirmed for AI Analyzer reuse.');
      } else {
        toast.success('Profile updated in session (backend /api/v2/profile pending deployment).');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const addEducation = () => {
    const item: EducationEntry = {
      id: `edu-${Date.now()}`,
      institution: '',
      degree: '',
      discipline: '',
      graduationDate: '',
      gpa: '',
      gradingScale: '4.0',
      evidenceDocumentId: null,
      evidenceTier: 'User-provided statement',
    };
    setProfile((p) => ({ ...p, education: [...p.education, item] }));
  };

  const addPublication = () => {
    const item: PublicationEntry = {
      id: `pub-${Date.now()}`,
      title: '',
      venue: '',
      doi: '',
      authorshipRole: 'First Author',
      year: '',
    };
    setProfile((p) => ({
      ...p,
      research: { ...p.research, publications: [...p.research.publications, item] },
    }));
  };

  const addLanguage = () => {
    const item: LanguageEvidenceEntry = {
      id: `lang-${Date.now()}`,
      testName: '',
      score: '',
      cefrLevel: '',
      testDate: '',
      validity: '',
      supportingDocumentId: null,
      evidenceTier: 'User-provided statement',
    };
    setProfile((p) => ({ ...p, languages: [...p.languages, item] }));
  };

  const addReferee = () => {
    const item: RefereeEntry = {
      id: `ref-${Date.now()}`,
      name: '',
      institution: '',
      role: '',
      email: '',
      consentStatus: 'Pending',
    };
    setProfile((p) => ({ ...p, references: [...p.references, item] }));
  };

  if (loading) return <LoadingState label="Loading academic profile…" rows={5} />;

  return (
    <form onSubmit={handleSave} className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <h1>Academic Profile</h1>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            Confirmed facts here power AI Analyzer eligibility checks without re-uploading documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/documents"
            className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--ov-border)] bg-[var(--ov-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ov-navy)] hover:bg-[var(--ov-bg)] hover:no-underline"
          >
            Private Document Library
          </Link>
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving…' : 'Confirm & Save Profile'}
          </Button>
        </div>
      </header>

      {/* Personal */}
      <section className="card p-5 space-y-4">
        <div className="border-b border-[var(--ov-border)] pb-2">
          <h2 className="text-base font-semibold text-[var(--ov-navy)]">Personal Details</h2>
          <p className="text-xs text-[var(--ov-text-muted)]">
            Private identity and contact details stay isolated from public opportunity records.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Input
            label="Full Name"
            value={profile.personal.fullName}
            onChange={(e) =>
              setProfile((p) => ({ ...p, personal: { ...p.personal, fullName: e.target.value } }))
            }
          />
          <Input
            label="Nationality"
            value={profile.personal.nationality}
            onChange={(e) =>
              setProfile((p) => ({ ...p, personal: { ...p.personal, nationality: e.target.value } }))
            }
          />
          <Input
            label="Residence Country"
            value={profile.personal.residenceCountry}
            onChange={(e) =>
              setProfile((p) => ({ ...p, personal: { ...p.personal, residenceCountry: e.target.value } }))
            }
          />
          <Input
            label="Private Contact Details"
            value={profile.personal.contactDetails}
            onChange={(e) =>
              setProfile((p) => ({ ...p, personal: { ...p.personal, contactDetails: e.target.value } }))
            }
          />
          <Select
            label="Preferred Time Zone"
            value={profile.personal.preferredTimeZone}
            onChange={(e) =>
              setProfile((p) => ({ ...p, personal: { ...p.personal, preferredTimeZone: e.target.value } }))
            }
          >
            <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
            <option value="UTC">UTC</option>
            <option value="Europe/London">Europe/London</option>
            <option value="Europe/Zurich">Europe/Zurich</option>
          </Select>
        </div>
      </section>

      {/* Education */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--ov-border)] pb-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--ov-navy)]">Education</h2>
            <p className="text-xs text-[var(--ov-text-muted)]">Degrees, disciplines, GPA, and evidence tier.</p>
          </div>
          <Button variant="secondary" size="sm" onClick={addEducation}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Education
          </Button>
        </div>

        {profile.education.length === 0 ? (
          <p className="text-xs text-[var(--ov-text-muted)]">No education entries added yet.</p>
        ) : (
          <div className="space-y-4">
            {profile.education.map((edu, idx) => (
              <div key={edu.id} className="rounded-md border border-[var(--ov-border)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--ov-navy)]">
                    Degree #{idx + 1} · Tier: {edu.evidenceTier}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove education ${idx + 1}`}
                    onClick={() =>
                      setProfile((p) => ({
                        ...p,
                        education: p.education.filter((x) => x.id !== edu.id),
                      }))
                    }
                    className="text-xs text-[var(--ov-danger)] hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Input
                    label="Institution"
                    value={edu.institution}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        education: p.education.map((x) => (x.id === edu.id ? { ...x, institution: e.target.value } : x)),
                      }))
                    }
                  />
                  <Input
                    label="Degree"
                    value={edu.degree}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        education: p.education.map((x) => (x.id === edu.id ? { ...x, degree: e.target.value } : x)),
                      }))
                    }
                  />
                  <Input
                    label="Discipline"
                    value={edu.discipline}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        education: p.education.map((x) => (x.id === edu.id ? { ...x, discipline: e.target.value } : x)),
                      }))
                    }
                  />
                  <Input
                    label="Graduation / Award Date"
                    type="date"
                    value={edu.graduationDate}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        education: p.education.map((x) => (x.id === edu.id ? { ...x, graduationDate: e.target.value } : x)),
                      }))
                    }
                  />
                  <Input
                    label="GPA & Grading Scale"
                    value={`${edu.gpa}${edu.gradingScale ? ` / ${edu.gradingScale}` : ''}`}
                    onChange={(e) => {
                      const [gpa, scale = ''] = e.target.value.split('/').map((s) => s.trim());
                      setProfile((p) => ({
                        ...p,
                        education: p.education.map((x) =>
                          x.id === edu.id ? { ...x, gpa, gradingScale: scale } : x
                        ),
                      }));
                    }}
                    placeholder="e.g. 3.85 / 4.0"
                  />
                  <Select
                    label="Evidence Tier"
                    value={edu.evidenceTier}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        education: p.education.map((x) =>
                          x.id === edu.id ? { ...x, evidenceTier: e.target.value as EvidenceTier } : x
                        ),
                      }))
                    }
                  >
                    {EVIDENCE_TIERS.map((tier) => (
                      <option key={tier} value={tier}>{tier}</option>
                    ))}
                  </Select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Research */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--ov-border)] pb-2">
          <h2 className="text-base font-semibold text-[var(--ov-navy)]">Research, Skills & Publications</h2>
          <Button variant="secondary" size="sm" onClick={addPublication}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Publication
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Research Interests (comma-separated)"
            value={profile.research.researchInterests.join(', ')}
            onChange={(e) =>
              setProfile((p) => ({
                ...p,
                research: {
                  ...p.research,
                  researchInterests: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                },
              }))
            }
          />
          <Input
            label="Technical Skills (comma-separated)"
            value={profile.research.technicalSkills.join(', ')}
            onChange={(e) =>
              setProfile((p) => ({
                ...p,
                research: {
                  ...p.research,
                  technicalSkills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                },
              }))
            }
          />
          <Input
            label="Programming Languages (comma-separated)"
            value={profile.research.programmingLanguages.join(', ')}
            onChange={(e) =>
              setProfile((p) => ({
                ...p,
                research: {
                  ...p.research,
                  programmingLanguages: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                },
              }))
            }
          />
          <Input
            label="Portfolio / Project Links (comma-separated)"
            value={profile.research.portfolioLinks.join(', ')}
            onChange={(e) =>
              setProfile((p) => ({
                ...p,
                research: {
                  ...p.research,
                  portfolioLinks: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                },
              }))
            }
          />
        </div>

        <Textarea
          label="Professional / Research Experience"
          value={profile.research.experienceSummary}
          onChange={(e) =>
            setProfile((p) => ({
              ...p,
              research: { ...p.research, experienceSummary: e.target.value },
            }))
          }
          className="min-h-[90px]"
        />

        {profile.research.publications.map((pub, idx) => (
          <div key={pub.id} className="grid gap-3 sm:grid-cols-4 rounded-md border border-[var(--ov-border)] p-3">
            <Input
              label={`Publication #${idx + 1} Title`}
              value={pub.title}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  research: {
                    ...p.research,
                    publications: p.research.publications.map((x) =>
                      x.id === pub.id ? { ...x, title: e.target.value } : x
                    ),
                  },
                }))
              }
            />
            <Input
              label="DOI"
              value={pub.doi}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  research: {
                    ...p.research,
                    publications: p.research.publications.map((x) =>
                      x.id === pub.id ? { ...x, doi: e.target.value } : x
                    ),
                  },
                }))
              }
            />
            <Input
              label="Authorship Role"
              value={pub.authorshipRole}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  research: {
                    ...p.research,
                    publications: p.research.publications.map((x) =>
                      x.id === pub.id ? { ...x, authorshipRole: e.target.value } : x
                    ),
                  },
                }))
              }
            />
            <Input
              label="Venue & Year"
              value={pub.venue}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  research: {
                    ...p.research,
                    publications: p.research.publications.map((x) =>
                      x.id === pub.id ? { ...x, venue: e.target.value } : x
                    ),
                  },
                }))
              }
            />
          </div>
        ))}
      </section>

      {/* Language Evidence */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--ov-border)] pb-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--ov-navy)]">Language Evidence</h2>
            <p className="text-xs text-[var(--ov-text-muted)]">
              EnglishScore is never automatically converted into IELTS, TOEFL, or C1 certification.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={addLanguage}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Language Test
          </Button>
        </div>

        {profile.languages.map((lang) => {
          const guard = evaluateLanguageEquivalenceGuard(lang);
          return (
            <div key={lang.id} className="rounded-md border border-[var(--ov-border)] p-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <Input
                  label="Test Name"
                  value={lang.testName}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      languages: p.languages.map((x) =>
                        x.id === lang.id ? { ...x, testName: e.target.value } : x
                      ),
                    }))
                  }
                  placeholder="e.g. IELTS Academic"
                />
                <Input
                  label="Score"
                  value={lang.score}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      languages: p.languages.map((x) =>
                        x.id === lang.id ? { ...x, score: e.target.value } : x
                      ),
                    }))
                  }
                />
                <Input
                  label="CEFR Level (if documented)"
                  value={lang.cefrLevel}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      languages: p.languages.map((x) =>
                        x.id === lang.id ? { ...x, cefrLevel: e.target.value } : x
                      ),
                    }))
                  }
                />
                <Input
                  label="Test Date"
                  type="date"
                  value={lang.testDate}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      languages: p.languages.map((x) =>
                        x.id === lang.id ? { ...x, testDate: e.target.value } : x
                      ),
                    }))
                  }
                />
                <Select
                  label="Evidence Tier"
                  value={lang.evidenceTier}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      languages: p.languages.map((x) =>
                        x.id === lang.id ? { ...x, evidenceTier: e.target.value as EvidenceTier } : x
                      ),
                    }))
                  }
                >
                  {EVIDENCE_TIERS.map((tier) => (
                    <option key={tier} value={tier}>{tier}</option>
                  ))}
                </Select>
              </div>
              {guard.warning && (
                <p role="alert" className="text-xs text-[var(--ov-warning)] font-medium">
                  {guard.warning}
                </p>
              )}
            </div>
          );
        })}
      </section>

      {/* References */}
      <section className="card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--ov-border)] pb-2">
          <h2 className="text-base font-semibold text-[var(--ov-navy)]">Academic & Professional References</h2>
          <Button variant="secondary" size="sm" onClick={addReferee}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Referee
          </Button>
        </div>

        {profile.references.map((ref) => (
          <div key={ref.id} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 rounded-md border border-[var(--ov-border)] p-3">
            <Input
              label="Referee Name"
              value={ref.name}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  references: p.references.map((x) => (x.id === ref.id ? { ...x, name: e.target.value } : x)),
                }))
              }
            />
            <Input
              label="Institution"
              value={ref.institution}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  references: p.references.map((x) =>
                    x.id === ref.id ? { ...x, institution: e.target.value } : x
                  ),
                }))
              }
            />
            <Input
              label="Role"
              value={ref.role}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  references: p.references.map((x) => (x.id === ref.id ? { ...x, role: e.target.value } : x)),
                }))
              }
            />
            <Input
              label="Email / Contact"
              value={ref.email}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  references: p.references.map((x) => (x.id === ref.id ? { ...x, email: e.target.value } : x)),
                }))
              }
            />
            <Select
              label="Availability / Consent"
              value={ref.consentStatus}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  references: p.references.map((x) =>
                    x.id === ref.id
                      ? { ...x, consentStatus: e.target.value as RefereeEntry['consentStatus'] }
                      : x
                  ),
                }))
              }
            >
              <option value="Confirmed">Confirmed</option>
              <option value="Pending">Pending</option>
              <option value="Declined">Declined</option>
            </Select>
          </div>
        ))}
      </section>

      {/* AI transmission consent */}
      <section className="card p-5">
        <label className="flex items-start gap-2.5 text-xs text-[var(--ov-text)] cursor-pointer">
          <input
            type="checkbox"
            checked={profile.aiDocumentSharingAuthorized}
            onChange={(e) =>
              setProfile((p) => ({ ...p, aiDocumentSharingAuthorized: e.target.checked }))
            }
            className="mt-0.5 rounded border-[var(--ov-border-strong)]"
          />
          <span>
            Authorize sending only confirmed profile facts (never full private documents unless explicitly approved per document) to selected AI Analyzer providers.
          </span>
        </label>
      </section>
    </form>
  );
}
