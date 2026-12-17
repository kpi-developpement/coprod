package com.kyntus.coprod_backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;

@Entity
@Table(
        name = "interventions",
        indexes = {
                @Index(name = "idx_inter_batch_region_type", columnList = "batch_id, region, type"),
                @Index(name = "idx_inter_batch_region_type_semaine", columnList = "batch_id, region, type, semaine"),
                @Index(name = "idx_inter_statut", columnList = "statut")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Intervention {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "batch_id", nullable = false)
    private ImportBatch batch;

    @Column(name = "region", length = 50)
    private String region;

    @Column(name = "type", length = 50)
    private String type;

    @Column(name = "statut", length = 100)
    private String statut;

    @Column(name = "semaine")
    private Integer semaine;

    // Colonnes utiles pour extensions futures (échecs, non-clos, détails)
    @Column(name = "num_inter", length = 50)
    private String numInter;

    @Column(name = "date_rdv")
    private LocalDate dateRdv;

    @Column(name = "societe", length = 100)
    private String societe;

    @Column(name = "motif_echec", length = 100)
    private String motifEchec;

    @Column(name = "echec_niveau_1", length = 150)
    private String echecNiveau1;

    @Column(name = "echec_niveau_2", length = 255)
    private String echecNiveau2;

    @Column(name = "non_clos_pda", length = 20)
    private String nonClosPda;

    // Renseignés uniquement pour les exports « Stock non clos »
    @Column(name = "technicien", length = 150)
    private String technicien;

    @Column(name = "commentaire", length = 500)
    private String commentaire;
}