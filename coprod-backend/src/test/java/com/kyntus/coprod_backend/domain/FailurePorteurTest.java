package com.kyntus.coprod_backend.domain;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FailurePorteurTest {

    @Test
    void mapsCodesToPorteurs() {
        assertEquals(FailurePorteur.ANC, porteur("A5", null, null));
        assertEquals(FailurePorteur.ANC_RESEAUX, porteur("O6", null, "O6 - PB saturé"));
        assertEquals(FailurePorteur.ATS, porteur("R4", null, null));
        assertEquals(FailurePorteur.SOL_TECH, porteur("S7", null, null));
        assertEquals(FailurePorteur.CDD, porteur("T9", null, null));
        assertEquals(FailurePorteur.GUF, porteur("R3", null, null));
        assertEquals(FailurePorteur.NON_CLASSE, porteur("Z9", null, null));
    }

    @Test
    void splitsR2BetweenAncAndAts() {
        assertEquals(FailurePorteur.R2_ANC, FailurePorteur.resolveCodeKey("R2", null, "R2 - Refus de RDV"));
        assertEquals(FailurePorteur.R2_ANC, FailurePorteur.resolveCodeKey("R2", "Refus de rendez-vous", null));
        assertEquals(FailurePorteur.R2_ATS, FailurePorteur.resolveCodeKey("R2", "Problème de vente", "R2 - Autres motifs"));
        assertEquals(FailurePorteur.R2_ATS, FailurePorteur.resolveCodeKey("R2", null, null));
    }

    @Test
    void extractsCodeFromLabelWhenMotifMissing() {
        assertEquals("S1", FailurePorteur.resolveCodeKey(null, null, "S1 - Client absent"));
        assertEquals("A5", FailurePorteur.resolveCodeKey("a5", null, null));
        assertEquals(FailurePorteur.UNKNOWN_CODE, FailurePorteur.resolveCodeKey(null, null, null));
    }

    private static FailurePorteur porteur(String motif, String n1, String n2) {
        return FailurePorteur.fromCodeKey(FailurePorteur.resolveCodeKey(motif, n1, n2));
    }
}
