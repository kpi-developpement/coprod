package com.kyntus.coprod_backend.domain;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Porteur responsable d'un code d'échec (référentiel ATS/SFR).
 *
 * ANC            : A5, S1, S3, R0, R2 (Refus de rendez-vous)
 * ANC – Réseaux  : O6, E1
 * ATS            : R4, R1, R2 (Autres motifs)
 * SOL TECH       : S7, O8, O9
 * CDD            : T7, T9
 * GUF            : R3
 */
public enum FailurePorteur {
    ANC("ANC", List.of("A5", "S1", "S3", "R0", "R2")),
    ANC_RESEAUX("ANC – Réseaux", List.of("O6", "E1")),
    ATS("ATS", List.of("R4", "R1", "R2")),
    SOL_TECH("SOL TECH", List.of("S7", "O8", "O9")),
    CDD("CDD", List.of("T7", "T9")),
    GUF("GUF", List.of("R3")),
    NON_CLASSE("Non classé", List.of());

    public static final String R2_ANC = "R2_ANC";
    public static final String R2_ATS = "R2_ATS";
    public static final String UNKNOWN_CODE = "N/C";

    private static final Pattern CODE_PATTERN = Pattern.compile("^([A-Z]\\d{1,2})\\b");

    private static final Map<String, FailurePorteur> BY_CODE = Map.ofEntries(
            Map.entry("A5", ANC), Map.entry("S1", ANC), Map.entry("S3", ANC), Map.entry("R0", ANC),
            Map.entry(R2_ANC, ANC),
            Map.entry("O6", ANC_RESEAUX), Map.entry("E1", ANC_RESEAUX),
            Map.entry("R4", ATS), Map.entry("R1", ATS), Map.entry(R2_ATS, ATS),
            Map.entry("S7", SOL_TECH), Map.entry("O8", SOL_TECH), Map.entry("O9", SOL_TECH),
            Map.entry("T7", CDD), Map.entry("T9", CDD),
            Map.entry("R3", GUF)
    );

    private final String label;
    private final List<String> codes;

    FailurePorteur(String label, List<String> codes) {
        this.label = label;
        this.codes = codes;
    }

    public String getLabel() {
        return label;
    }

    public List<String> getCodes() {
        return codes;
    }

    /**
     * Construit la clé de code à partir des colonnes Excel.
     * R2 est scindé : "Refus de RDV" -> R2_ANC, sinon -> R2_ATS.
     */
    public static String resolveCodeKey(String motifEchec, String echecNiveau1, String echecNiveau2) {
        String code = extractCode(motifEchec);
        if (code == null) {
            code = extractCode(echecNiveau2);
        }
        if (code == null) {
            return UNKNOWN_CODE;
        }
        if ("R2".equals(code)) {
            return isRefusRdv(echecNiveau2) || isRefusRdv(echecNiveau1) ? R2_ANC : R2_ATS;
        }
        return code;
    }

    public static FailurePorteur fromCodeKey(String codeKey) {
        return BY_CODE.getOrDefault(codeKey, NON_CLASSE);
    }

    public static String displayLabel(String codeKey) {
        return switch (codeKey) {
            case R2_ANC -> "R2 – Refus RDV";
            case R2_ATS -> "R2 – Autres";
            default -> codeKey;
        };
    }

    private static String extractCode(String raw) {
        String norm = normalize(raw);
        if (norm == null) {
            return null;
        }
        Matcher m = CODE_PATTERN.matcher(norm);
        return m.find() ? m.group(1) : null;
    }

    private static boolean isRefusRdv(String raw) {
        String norm = normalize(raw);
        return norm != null && norm.contains("REFUS") && (norm.contains("RDV") || norm.contains("RENDEZ"));
    }

    private static String normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String decomposed = Normalizer.normalize(raw.trim(), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "").toUpperCase(Locale.ROOT);
    }
}
