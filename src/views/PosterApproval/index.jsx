import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  CardMedia,
  Grid,
  Typography,
} from '@mui/material';
import { Link } from 'react-router-dom';
import GordonSnackbar from 'components/Snackbar';
import GordonLoader from 'components/Loader';
import GordonUnauthenticated from 'components/GordonUnauthenticated';
import { useAuthGroups, useUser } from 'hooks';
import { AuthGroup } from 'services/auth';
import { approvePoster, getPendingPosters, rejectPoster } from 'services/poster';
import involvementService from 'services/involvements';
import sessionService from 'services/session';

const LOADER_SIZE = 50;

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : '—';

const PosterApproval = () => {
  const { profile, loading: loadingProfile } = useUser();
  const isFaculty = useAuthGroups(AuthGroup.Faculty);
  const [pendingPosters, setPendingPosters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clubNames, setClubNames] = useState({});
  const [busyPosterId, setBusyPosterId] = useState(null);
  const [snackbar, setSnackbar] = useState({ message: '', severity: '', open: false });

  const createSnackbar = (message, severity) => setSnackbar({ message, severity, open: true });

  const loadPending = useCallback(async () => {
    setLoading(true);
    try {
      setPendingPosters(await getPendingPosters());
    } catch (error) {
      console.error('Error loading pending posters:', error);
      createSnackbar('Could not load posters awaiting approval', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFaculty) loadPending();
  }, [isFaculty, loadPending]);

  // Map club codes to names for display; fall back to the code if lookup fails.
  useEffect(() => {
    if (!isFaculty) return;
    const loadClubNames = async () => {
      try {
        const { SessionCode } = await sessionService.getCurrent();
        const involvements = await involvementService.getAll(SessionCode);
        setClubNames(
          Object.fromEntries(
            involvements.map((inv) => [inv.ActivityCode, inv.ActivityDescription]),
          ),
        );
      } catch (error) {
        console.error('Error loading club names:', error);
      }
    };
    loadClubNames();
  }, [isFaculty]);

  const handleDecision = async (poster, decision) => {
    setBusyPosterId(poster.ID);
    try {
      if (decision === 'approve') {
        await approvePoster(poster.ID);
      } else {
        await rejectPoster(poster.ID);
      }
      setPendingPosters((prev) => prev.filter((p) => p.ID !== poster.ID));
      createSnackbar(
        `"${poster.Title}" ${decision === 'approve' ? 'approved' : 'rejected'}`,
        'success',
      );
    } catch (error) {
      console.error(`Error trying to ${decision} poster:`, error);
      if (error?.name === 'ConflictError') {
        createSnackbar(error.message, 'warning');
        loadPending();
      } else if (error?.name === 'NotFoundError') {
        createSnackbar(error.message || 'That poster no longer exists', 'warning');
        loadPending();
      } else {
        createSnackbar(`Could not ${decision} the poster. Please try again.`, 'error');
      }
    } finally {
      setBusyPosterId(null);
    }
  };

  if (loadingProfile) return <GordonLoader />;
  if (!profile) return <GordonUnauthenticated feature="Poster Approval" />;

  if (!isFaculty) {
    return (
      <Grid container justifyContent="center">
        <Grid item xs={12} lg={8}>
          <Card>
            <CardHeader title="Poster Approval" className="gc360_header" />
            <CardContent>
              <Typography>Only faculty members can review posters.</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    );
  }

  return (
    <Grid container justifyContent="center" spacing={4}>
      <Grid item xs={12} lg={8}>
        <Card>
          <CardHeader
            title={
              <Grid container direction="row" alignItems="center" paddingRight={'5px'}>
                <Grid item xs={7} align="left">
                  Posters Awaiting Approval
                </Grid>
                <Grid item xs={5} align="right">
                  <Button variant="contained" color="secondary" component={Link} to="/posters">
                    Back to Posters
                  </Button>
                </Grid>
              </Grid>
            }
            className="gc360_header"
          />
          <CardContent>
            {loading ? (
              <GordonLoader size={LOADER_SIZE} />
            ) : pendingPosters.length === 0 ? (
              <Typography align="center" padding={4}>
                No posters are waiting for approval.
              </Typography>
            ) : (
              <Grid container direction="row" spacing={4}>
                {pendingPosters.map((poster) => (
                  <Grid item xs={12} sm={6} md={4} key={poster.ID}>
                    <Card
                      variant="outlined"
                      sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}
                    >
                      <CardMedia
                        loading="lazy"
                        component="img"
                        alt={poster.Title}
                        src={poster.ImagePath}
                        title={poster.Title}
                      />
                      <CardContent sx={{ flexGrow: 1 }}>
                        <Typography variant="h6">{poster.Title}</Typography>
                        <Typography variant="body2" color="textSecondary" gutterBottom>
                          {clubNames[poster.ClubCode] ?? poster.ClubCode}
                        </Typography>
                        <Typography variant="body2">
                          <strong>Visible:</strong> {formatDate(poster.VisibleDate)}
                        </Typography>
                        <Typography variant="body2" gutterBottom>
                          <strong>Expires:</strong> {formatDate(poster.ExpirationDate)}
                        </Typography>
                        {poster.Description && (
                          <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>
                            {poster.Description}
                          </Typography>
                        )}
                      </CardContent>
                      <CardActions sx={{ justifyContent: 'flex-end' }}>
                        <Button
                          variant="outlined"
                          color="error"
                          disabled={busyPosterId === poster.ID}
                          onClick={() => handleDecision(poster, 'reject')}
                        >
                          Reject
                        </Button>
                        <Button
                          variant="contained"
                          color="secondary"
                          disabled={busyPosterId === poster.ID}
                          onClick={() => handleDecision(poster, 'approve')}
                        >
                          Approve
                        </Button>
                      </CardActions>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            )}
          </CardContent>
        </Card>
      </Grid>
      <GordonSnackbar
        open={snackbar.open}
        text={snackbar.message}
        severity={snackbar.severity}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
      />
    </Grid>
  );
};

export default PosterApproval;
