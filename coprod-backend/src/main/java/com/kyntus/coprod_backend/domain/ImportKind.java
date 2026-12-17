package com.kyntus.coprod_backend.domain;

import java.util.Locale;

/**
 * Nature d'un fichier injecté.
 * <ul>
 *   <li>ACTIVITE : export d'activité (suivi CEM, échecs) utilisé par le dashboard Production</li>
 *   <li>STOCK_NON_CLOS : export des interventions non clôturées (page Stock non clos)</li>
 * </ul>
 */
public enum ImportKind {
    ACTIVITE,
    STOCK_NON_CLOS;

    public static ImportKind from(String value) {
        if (value == null || value.isBlank()) return ACTIVITE;
        String v = value.trim().toUpperCase(Locale.ROOT).replace('-', '_').replace(' ', '_');
        if (v.startsWith("STOCK") || v.equals("NON_CLOS")) return STOCK_NON_CLOS;
        if (v.equals("ACTIVITE") || v.equals("ACTIVITY")) return ACTIVITE;
        throw new IllegalArgumentException("Type de fichier inconnu : " + value);
    }
}
