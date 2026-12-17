package com.kyntus.coprod_backend.domain;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Tranches d'ancienneté du stock non clos (cahier « Suivi hebdomadaire des non clos »).
 * <p>
 * Date repère = la veille de l'export. Ancienneté = date repère − « Date de rdv », en jours :
 * <ul>
 *   <li>&lt;5 j : de la veille à 5 jours (les RDV postérieurs à la date repère tombent ici)</li>
 *   <li>&gt;5 j : de 6 à 15 jours</li>
 *   <li>&gt;15 j : de 16 à 30 jours</li>
 *   <li>&gt;30 j : de 31 à 60 jours</li>
 *   <li>&gt;60 j : 61 jours et plus</li>
 * </ul>
 */
public enum StockTranche {
    LT5("<5 j", 0, 5),
    GT5(">5 j", 6, 15),
    GT15(">15 j", 16, 30),
    GT30(">30 j", 31, 60),
    GT60(">60 j", 61, null),
    SANS_DATE("Sans date", null, null);

    private final String label;
    private final Integer minJours;
    private final Integer maxJours;

    StockTranche(String label, Integer minJours, Integer maxJours) {
        this.label = label;
        this.minJours = minJours;
        this.maxJours = maxJours;
    }

    public String getLabel() {
        return label;
    }

    public Integer getMinJours() {
        return minJours;
    }

    public Integer getMaxJours() {
        return maxJours;
    }

    /** Ancienneté en jours, jamais négative (RDV après la date repère = 0). Null si pas de date. */
    public static Integer ageInDays(LocalDate dateRdv, LocalDate dateReference) {
        if (dateRdv == null || dateReference == null) return null;
        long days = ChronoUnit.DAYS.between(dateRdv, dateReference);
        return (int) Math.max(0, Math.min(days, 100_000));
    }

    public static StockTranche ofAge(Integer age) {
        if (age == null) return SANS_DATE;
        if (age <= 5) return LT5;
        if (age <= 15) return GT5;
        if (age <= 30) return GT15;
        if (age <= 60) return GT30;
        return GT60;
    }

    public static StockTranche of(LocalDate dateRdv, LocalDate dateReference) {
        return ofAge(ageInDays(dateRdv, dateReference));
    }

    /** Compte dans le KPI « Ancienneté &gt;15 J » (tranches &gt;15, &gt;30 et &gt;60). */
    public boolean isOver15() {
        return this == GT15 || this == GT30 || this == GT60;
    }

    /** Compte dans le KPI « Ancienneté &gt;30 J » (tranches &gt;30 et &gt;60). */
    public boolean isOver30() {
        return this == GT30 || this == GT60;
    }

    /** Date repère par défaut : la veille de l'export (ou de l'injection si la date d'export est inconnue). */
    public static LocalDate defaultReference(LocalDate exportDate, LocalDate uploadDate) {
        LocalDate base = exportDate != null ? exportDate : uploadDate;
        return base != null ? base.minusDays(1) : LocalDate.now().minusDays(1);
    }
}
